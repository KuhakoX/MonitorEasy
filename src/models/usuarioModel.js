import bcrypt from "bcryptjs";
import db from "../backend/bd/db.js";
import { validarSelecaoMaterias } from "../backend/materiasValidation.js";

const SALT_ROUNDS = 12;

function formatarMonitor(monitor) {
  const {
    materiaLegada,
    materiasConfiguradas = [],
    ...dadosMonitor
  } = monitor;
  const materias =
    materiasConfiguradas.length > 0
      ? materiasConfiguradas
      : [materiaLegada].filter(Boolean);

  return {
    ...dadosMonitor,
    materia: materias.join(", ") || "Monitor",
    avaliacao: dadosMonitor.avaliacao
      ? String(dadosMonitor.avaliacao)
      : "Sem nota",
  };
}

async function getMonitorAgendaId(idUsuario) {
  const { rows } = await db.query(
    "SELECT id_monitor FROM monitor WHERE usuario_id = $1 LIMIT 1",
    [idUsuario],
  );

  return rows[0]?.id_monitor || null;
}

async function withTransaction(callback) {
  const connection = await db.connect();

  try {
    await connection.query("BEGIN");
    const result = await callback(connection);
    await connection.query("COMMIT");
    return result;
  } catch (error) {
    await connection.query("ROLLBACK");
    throw error;
  } finally {
    connection.release();
  }
}

export async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export async function createUsuario(nome, email, senha, tipoUsuario) {
  const senhaHash = await hashPassword(senha);
  const tipoNormalizado = tipoUsuario.trim().toLowerCase();

  return withTransaction(async (connection) => {
    const { rows } = await connection.query(
      `
        INSERT INTO usuario (nome, email, senha_hash, tipo_usuario)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT ((lower(email))) DO NOTHING
        RETURNING
          id_usuario AS id,
          nome,
          email,
          tipo_usuario AS "tipoUsuario",
          administrador,
          suspenso
      `,
      [nome.trim(), email.trim(), senhaHash, tipoNormalizado],
    );

    if (!rows[0]) {
      return null;
    }

    if (tipoNormalizado === "monitor") {
      await connection.query(
        "INSERT INTO monitor (usuario_id) VALUES ($1)",
        [rows[0].id],
      );
    }

    return rows[0];
  });
}

export async function findUsuarioByEmail(email) {
  const { rows } = await db.query(
    `
      SELECT
        id_usuario AS id,
        nome,
        email,
        senha_hash AS senha,
        tipo_usuario AS "tipoUsuario",
        administrador,
        suspenso
      FROM usuario
      WHERE lower(email) = lower($1)
      LIMIT 1
    `,
    [email.trim()],
  );

  return rows[0];
}

export async function getUsuarioAutenticado(idUsuario) {
  const { rows } = await db.query(
    `
      SELECT
        id_usuario AS id,
        nome,
        email,
        tipo_usuario AS "tipoUsuario",
        administrador,
        c.foto_perfil_path AS "fotoPerfilPath"
      FROM usuario
      LEFT JOIN usuario_configuracao c ON c.usuario_id = usuario.id_usuario
      WHERE id_usuario = $1
        AND suspenso = FALSE
      LIMIT 1
    `,
    [idUsuario],
  );

  return rows[0];
}

export async function getAllUsuarios() {
  const { rows } = await db.query(
    `
      SELECT
        id_usuario AS id,
        nome,
        email,
        tipo_usuario AS "tipoUsuario"
      FROM usuario
      ORDER BY nome
    `,
  );

  return rows;
}

export async function getMaterias(incluirInativas = false) {
  const { rows } = await db.query(
    `
      SELECT id_materia AS id, nome, ativa
      FROM materias
      WHERE $1::boolean OR ativa = TRUE
      ORDER BY lower(nome)
    `,
    [incluirInativas],
  );

  return rows;
}

export async function getConfiguracoesUsuario(idUsuario) {
  const { rows } = await db.query(
    `
      SELECT
        u.id_usuario AS id,
        u.nome,
        u.email,
        u.tipo_usuario AS "tipoUsuario",
        c.biografia,
        c.foto_perfil_path AS "fotoPerfilPath",
        COALESCE(
          (
            SELECT json_agg(
              json_build_object('id', ma.id_materia, 'nome', ma.nome)
              ORDER BY ma.nome
            )
            FROM monitor_materias mm
            INNER JOIN materias ma ON ma.id_materia = mm.materia_id
            WHERE mm.monitor_id = m.id_monitor
          ),
          CASE
            WHEN legado.nome IS NULL THEN '[]'::json
            ELSE json_build_array(
              json_build_object('id', legado.id_materia, 'nome', legado.nome)
            )
          END
        ) AS materias
      FROM usuario u
      LEFT JOIN usuario_configuracao c ON c.usuario_id = u.id_usuario
      LEFT JOIN monitor m ON m.usuario_id = u.id_usuario
      LEFT JOIN materias legado ON legado.id_materia = m.materia_id
      WHERE u.id_usuario = $1
      LIMIT 1
    `,
    [idUsuario],
  );

  const usuario = rows[0];

  if (!usuario) {
    return null;
  }

  return {
    ...usuario,
    biografia: usuario.biografia || "",
    materias: usuario.materias || [],
  };
}

export async function atualizarFotoPerfilPath(idUsuario, fotoPerfilPath) {
  return withTransaction(async (connection) => {
    const { rows: usuarios } = await connection.query(
      "SELECT id_usuario FROM usuario WHERE id_usuario = $1 FOR UPDATE",
      [idUsuario],
    );

    if (!usuarios[0]) {
      return { encontrado: false };
    }

    const { rows: configuracoes } = await connection.query(
      `
        SELECT foto_perfil_path AS "fotoPerfilPath"
        FROM usuario_configuracao
        WHERE usuario_id = $1
        FOR UPDATE
      `,
      [idUsuario],
    );
    const fotoAnterior = configuracoes[0]?.fotoPerfilPath || null;

    await connection.query(
      `
        INSERT INTO usuario_configuracao (usuario_id, foto_perfil_path)
        VALUES ($1, $2)
        ON CONFLICT (usuario_id)
        DO UPDATE SET foto_perfil_path = EXCLUDED.foto_perfil_path
      `,
      [idUsuario, fotoPerfilPath],
    );

    return { encontrado: true, fotoAnterior };
  });
}

export async function atualizarConfiguracoesUsuario(
  idUsuario,
  { nome, biografia, materiaIds },
) {
  return withTransaction(async (connection) => {
    const { rows } = await connection.query(
      `
        SELECT u.tipo_usuario, m.id_monitor
        FROM usuario u
        LEFT JOIN monitor m ON m.usuario_id = u.id_usuario
        WHERE u.id_usuario = $1
        FOR UPDATE OF u
      `,
      [idUsuario],
    );
    const usuario = rows[0];

    if (!usuario) {
      return { encontrado: false };
    }

    let monitorId = usuario.id_monitor;
    const materiasSelecionadas = [...new Set(materiaIds || [])];

    if (usuario.tipo_usuario.trim().toLowerCase() === "monitor") {
      if (!monitorId) {
        monitorId = (
          await connection.query(
            `
              INSERT INTO monitor (usuario_id)
              VALUES ($1)
              ON CONFLICT (usuario_id)
              DO UPDATE SET usuario_id = EXCLUDED.usuario_id
              RETURNING id_monitor
            `,
            [idUsuario],
          )
        ).rows[0].id_monitor;
      }

      const { rows: materiasSelecionadasNoCatalogo } = await connection.query(
        `
          SELECT
            materia.id_materia AS id,
            materia.ativa,
            EXISTS (
              SELECT 1
              FROM monitor_materias associacao
              WHERE associacao.monitor_id = $2
                AND associacao.materia_id = materia.id_materia
            ) AS associada
          FROM materias materia
          WHERE materia.id_materia = ANY($1::integer[])
        `,
        [materiasSelecionadas, monitorId],
      );

      if (
        !validarSelecaoMaterias(
          materiasSelecionadas,
          materiasSelecionadasNoCatalogo,
        )
      ) {
        return { materiasInvalidas: true };
      }
    }

    await connection.query(
      "UPDATE usuario SET nome = $1 WHERE id_usuario = $2",
      [nome, idUsuario],
    );

    await connection.query(
      `
        INSERT INTO usuario_configuracao (usuario_id, biografia)
        VALUES ($1, $2)
        ON CONFLICT (usuario_id)
        DO UPDATE SET biografia = EXCLUDED.biografia
      `,
      [idUsuario, biografia],
    );

    if (usuario.tipo_usuario.trim().toLowerCase() === "monitor") {
      await connection.query(
        "DELETE FROM monitor_materias WHERE monitor_id = $1",
        [monitorId],
      );

      for (const materiaId of materiasSelecionadas) {
        await connection.query(
          `
            INSERT INTO monitor_materias (monitor_id, materia_id)
            VALUES ($1, $2)
            ON CONFLICT DO NOTHING
          `,
          [monitorId, materiaId],
        );
      }
    }

    return { encontrado: true };
  });
}

export async function alterarSenhaUsuario(idUsuario, senhaAtual, novaSenha) {
  return withTransaction(async (connection) => {
    const { rows } = await connection.query(
      `
        SELECT senha_hash
        FROM usuario
        WHERE id_usuario = $1
        FOR UPDATE
      `,
      [idUsuario],
    );
    const usuario = rows[0];

    if (!usuario) {
      return { encontrado: false };
    }

    if (!(await verifyPassword(senhaAtual, usuario.senha_hash))) {
      return { senhaInvalida: true };
    }

    const senhaHash = await hashPassword(novaSenha);

    await connection.query(
      "UPDATE usuario SET senha_hash = $1 WHERE id_usuario = $2",
      [senhaHash, idUsuario],
    );

    return { encontrado: true };
  });
}

const monitorSelect = `
  SELECT
    u.id_usuario AS id,
    m.id_monitor AS "monitorId",
    u.nome,
    u.email,
    c.foto_perfil_path AS "fotoPerfilPath",
    legado.nome AS "materiaLegada",
    COALESCE(
      NULLIF(c.biografia, ''),
      legado.assunto,
      'Monitor cadastrado na plataforma.'
    ) AS descricao,
    (
      SELECT ROUND(AVG(r.nota)::numeric, 2)
      FROM monitor_review r
      WHERE r.monitor_id = m.id_monitor
    ) AS avaliacao,
    COALESCE(
      (
        SELECT array_agg(ma.nome ORDER BY ma.nome)
        FROM monitor_materias mm
        INNER JOIN materias ma ON ma.id_materia = mm.materia_id
        WHERE mm.monitor_id = m.id_monitor
      ),
      ARRAY[]::text[]
    ) AS "materiasConfiguradas"
  FROM usuario u
  LEFT JOIN monitor m ON m.usuario_id = u.id_usuario
  LEFT JOIN materias legado ON legado.id_materia = m.materia_id
  LEFT JOIN usuario_configuracao c ON c.usuario_id = u.id_usuario
`;

export async function getMonitores(materiaId) {
  const { rows } = await db.query(
    `
      ${monitorSelect}
      WHERE lower(trim(u.tipo_usuario)) = 'monitor'
        AND ($1::integer IS NULL OR EXISTS (
          SELECT 1
          FROM monitor_materias filtro
          INNER JOIN materias materia_filtro
            ON materia_filtro.id_materia = filtro.materia_id
          WHERE filtro.monitor_id = m.id_monitor
            AND filtro.materia_id = $1
            AND materia_filtro.ativa = TRUE
        ))
      ORDER BY u.nome
    `,
    [materiaId || null],
  );

  return rows.map(formatarMonitor);
}

export async function getMonitorById(idUsuario) {
  const { rows } = await db.query(
    `
      ${monitorSelect}
      WHERE u.id_usuario = $1
        AND lower(trim(u.tipo_usuario)) = 'monitor'
      LIMIT 1
    `,
    [idUsuario],
  );

  return rows[0] ? formatarMonitor(rows[0]) : null;
}

export async function getAulasMonitor(idUsuario, viewerId) {
  const idMonitor = await getMonitorAgendaId(idUsuario);

  if (!idMonitor) {
    return [];
  }

  const { rows } = await db.query(
    `
      SELECT
        ca.id_calendario AS id,
        ca.titulo,
        ca.descricao,
        ca.limite_alunos AS "limiteAlunos",
        to_char(ca.data_hora, 'YYYY-MM-DD') AS data,
        to_char(ca.data_hora, 'HH24:MI') AS hora,
        (
          SELECT COUNT(*)::integer
          FROM calendario_participante cp
          WHERE cp.calendario_id = ca.id_calendario
        ) AS "alunosInscritos",
        EXISTS (
          SELECT 1
          FROM calendario_participante cp
          WHERE cp.calendario_id = ca.id_calendario
            AND cp.usuario_id = $2
        ) AS "inscrito"
      FROM calendario ca
      INNER JOIN monitor m ON m.id_monitor = ca.monitor_id
      WHERE ca.monitor_id = $1
      ORDER BY ca.data_hora
    `,
    [idMonitor, viewerId],
  );

  return rows;
}

export async function createAulaMonitor(
  idUsuario,
  data,
  hora,
  titulo,
  descricao,
  limiteAlunos,
) {
  const idMonitor = await getMonitorAgendaId(idUsuario);

  if (!idMonitor) {
    return null;
  }

  const { rows } = await db.query(
    `
      INSERT INTO calendario (
        data_hora,
        titulo,
        descricao,
        limite_alunos,
        monitor_id
      )
      VALUES ($1::date + $2::time, $3, $4, $5, $6)
      RETURNING id_calendario AS id
    `,
    [data, hora, titulo, descricao, limiteAlunos, idMonitor],
  );

  return rows[0];
}

export async function updateAulaMonitor(
  idAula,
  idUsuario,
  data,
  hora,
  titulo,
  descricao,
  limiteAlunos,
) {
  return withTransaction(async (connection) => {
    const { rows: aulas } = await connection.query(
      `
        SELECT ca.id_calendario
        FROM calendario ca
        INNER JOIN monitor m ON m.id_monitor = ca.monitor_id
        WHERE ca.id_calendario = $1
          AND m.usuario_id = $2
        FOR UPDATE OF ca
      `,
      [idAula, idUsuario],
    );

    if (!aulas[0]) {
      return null;
    }

    const { rows: inscritos } = await connection.query(
      `
        SELECT COUNT(*)::integer AS total
        FROM calendario_participante
        WHERE calendario_id = $1
      `,
      [idAula],
    );

    if (inscritos[0].total > limiteAlunos) {
      return { limiteInsuficiente: true };
    }

    const { rows } = await connection.query(
      `
        UPDATE calendario
        SET
          data_hora = $1::date + $2::time,
          titulo = $3,
          descricao = $4,
          limite_alunos = $5
        WHERE id_calendario = $6
        RETURNING id_calendario AS id
      `,
      [data, hora, titulo, descricao, limiteAlunos, idAula],
    );

    return rows[0] || null;
  });
}

export async function deleteAulaMonitor(idAula, idUsuario) {
  const { rows } = await db.query(
    `
      DELETE FROM calendario ca
      USING monitor m
      WHERE ca.id_calendario = $1
        AND ca.monitor_id = m.id_monitor
        AND m.usuario_id = $2
      RETURNING ca.id_calendario AS id
    `,
    [idAula, idUsuario],
  );

  return rows[0] || null;
}

export async function listMonitorMaterials(idUsuario) {
  const idMonitor = await getMonitorAgendaId(idUsuario);

  if (!idMonitor) {
    return [];
  }

  const { rows } = await db.query(
    `
      SELECT
        id_material AS id,
        titulo,
        descricao,
        nome_arquivo AS "nomeArquivo",
        content_type AS "contentType",
        tamanho_bytes AS "tamanhoBytes",
        criado_em AS "criadoEm"
      FROM monitor_material
      WHERE monitor_id = $1
        AND arquivo_enviado = TRUE
      ORDER BY criado_em DESC
    `,
    [idMonitor],
  );

  return rows;
}

export async function createMonitorMaterial(
  idUsuario,
  { titulo, descricao, storagePath, fileName, contentType, fileSize },
) {
  const idMonitor = await getMonitorAgendaId(idUsuario);

  if (!idMonitor) {
    return null;
  }

  const { rows } = await db.query(
    `
      INSERT INTO monitor_material (
        monitor_id,
        titulo,
        descricao,
        storage_path,
        nome_arquivo,
        content_type,
        tamanho_bytes,
        arquivo_enviado
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING
        id_material AS id,
        titulo,
        descricao,
        nome_arquivo AS "nomeArquivo",
        content_type AS "contentType",
        tamanho_bytes AS "tamanhoBytes",
        criado_em AS "criadoEm"
    `,
    [
      idMonitor,
      titulo,
      descricao,
      storagePath,
      fileName,
      contentType,
      fileSize,
      !storagePath,
    ],
  );

  return rows[0];
}

export async function markMonitorMaterialUploaded(idMaterial, idUsuario) {
  const { rows } = await db.query(
    `
      UPDATE monitor_material mm
      SET arquivo_enviado = TRUE
      FROM monitor m
      WHERE mm.id_material = $1
        AND mm.monitor_id = m.id_monitor
        AND m.usuario_id = $2
        AND mm.storage_path IS NOT NULL
      RETURNING
        mm.id_material AS id,
        mm.titulo,
        mm.descricao,
        mm.nome_arquivo AS "nomeArquivo",
        mm.content_type AS "contentType",
        mm.tamanho_bytes AS "tamanhoBytes",
        mm.criado_em AS "criadoEm"
    `,
    [idMaterial, idUsuario],
  );

  return rows[0] || null;
}

export async function getMonitorMaterial(idMaterial, idUsuario) {
  const { rows } = await db.query(
    `
      SELECT
        mm.id_material AS id,
        mm.monitor_id AS "monitorId",
        mm.titulo,
        mm.descricao,
        mm.storage_path AS "storagePath",
        mm.nome_arquivo AS "nomeArquivo",
        mm.content_type AS "contentType",
        mm.tamanho_bytes AS "tamanhoBytes",
        mm.arquivo_enviado AS "arquivoEnviado"
      FROM monitor_material mm
      INNER JOIN monitor m ON m.id_monitor = mm.monitor_id
      WHERE mm.id_material = $1
        AND m.usuario_id = $2
      LIMIT 1
    `,
    [idMaterial, idUsuario],
  );

  return rows[0] || null;
}

export async function getMonitorMaterialByProfile(idMaterial, idMonitorUsuario) {
  const { rows } = await db.query(
    `
      SELECT
        mm.id_material AS id,
        mm.monitor_id AS "monitorId",
        mm.titulo,
        mm.descricao,
        mm.storage_path AS "storagePath",
        mm.nome_arquivo AS "nomeArquivo",
        mm.content_type AS "contentType",
        mm.tamanho_bytes AS "tamanhoBytes",
        mm.arquivo_enviado AS "arquivoEnviado"
      FROM monitor_material mm
      INNER JOIN monitor m ON m.id_monitor = mm.monitor_id
      WHERE mm.id_material = $1
        AND m.usuario_id = $2
        AND mm.arquivo_enviado = TRUE
      LIMIT 1
    `,
    [idMaterial, idMonitorUsuario],
  );

  return rows[0] || null;
}

export async function deleteMonitorMaterialRecord(idMaterial, idUsuario) {
  const { rows } = await db.query(
    `
      DELETE FROM monitor_material mm
      USING monitor m
      WHERE mm.id_material = $1
        AND mm.monitor_id = m.id_monitor
        AND m.usuario_id = $2
      RETURNING mm.id_material AS id
    `,
    [idMaterial, idUsuario],
  );

  return rows[0] || null;
}

export async function listMonitorReviews(idUsuario, viewerId) {
  const idMonitor = await getMonitorAgendaId(idUsuario);

  if (!idMonitor) {
    return { average: 0, count: 0, reviews: [], myReview: null };
  }

  const [{ rows: reviews }, { rows: aggregate }] = await Promise.all([
    db.query(
      `
        SELECT
          r.id_review AS id,
          r.usuario_id AS "usuarioId",
          u.nome AS "autor",
          r.nota,
          r.comentario,
          r.criado_em AS "criadoEm",
          r.atualizado_em AS "atualizadoEm"
        FROM monitor_review r
        INNER JOIN usuario u ON u.id_usuario = r.usuario_id
        WHERE r.monitor_id = $1
        ORDER BY r.criado_em DESC
      `,
      [idMonitor],
    ),
    db.query(
      `
        SELECT
          COALESCE(ROUND(AVG(nota)::numeric, 2), 0) AS average,
          COUNT(*)::integer AS count
        FROM monitor_review
        WHERE monitor_id = $1
      `,
      [idMonitor],
    ),
  ]);

  const minhaAvaliacao =
    reviews.find((review) => review.usuarioId === viewerId) || null;

  return {
    average: Number(aggregate[0].average),
    count: aggregate[0].count,
    reviews: reviews.map(({ usuarioId, ...review }) => ({
      ...review,
      minha: usuarioId === viewerId,
    })),
    myReview: minhaAvaliacao
      ? {
          id: minhaAvaliacao.id,
          nota: minhaAvaliacao.nota,
          comentario: minhaAvaliacao.comentario,
          criadoEm: minhaAvaliacao.criadoEm,
          atualizadoEm: minhaAvaliacao.atualizadoEm,
        }
      : null,
  };
}

export async function createMonitorReview(
  idMonitorUsuario,
  idAutor,
  nota,
  comentario,
) {
  const idMonitor = await getMonitorAgendaId(idMonitorUsuario);

  if (!idMonitor) {
    return null;
  }

  const { rows } = await db.query(
    `
      INSERT INTO monitor_review (monitor_id, usuario_id, nota, comentario)
      VALUES ($1, $2, $3, $4)
      RETURNING id_review AS id
    `,
    [idMonitor, idAutor, nota, comentario],
  );

  return rows[0] || null;
}

export async function updateMonitorReview(
  idReview,
  idMonitorUsuario,
  idAutor,
  nota,
  comentario,
) {
  const { rows } = await db.query(
    `
      UPDATE monitor_review r
      SET
        nota = $1,
        comentario = $2,
        atualizado_em = now()
      FROM monitor m
      WHERE r.id_review = $3
        AND r.monitor_id = m.id_monitor
        AND m.usuario_id = $4
        AND r.usuario_id = $5
      RETURNING r.id_review AS id
    `,
    [nota, comentario, idReview, idMonitorUsuario, idAutor],
  );

  return rows[0] || null;
}

export async function deleteMonitorReview(
  idReview,
  idMonitorUsuario,
  idAutor,
  moderador,
) {
  const { rows } = await db.query(
    `
      DELETE FROM monitor_review r
      USING monitor m
      WHERE r.id_review = $1
        AND r.monitor_id = m.id_monitor
        AND m.usuario_id = $2
        AND (r.usuario_id = $3 OR $4::boolean)
      RETURNING r.id_review AS id
    `,
    [idReview, idMonitorUsuario, idAutor, moderador],
  );

  return rows[0] || null;
}
