import db from "../backend/bd/db.js";
import {
  validarExclusaoUsuario,
  validarSuspensaoUsuario,
} from "../backend/adminPolicy.js";
import { removerArquivosMaterial } from "../backend/storage.js";

const ADMIN_LOCK_ID = 21071;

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

async function lockAdminChanges(connection) {
  await connection.query("SELECT pg_advisory_xact_lock($1)", [ADMIN_LOCK_ID]);
}

export async function createMateria(nome) {
  const { rows } = await db.query(
    `
      INSERT INTO materias (nome)
      VALUES ($1)
      RETURNING id_materia AS id, nome, ativa
    `,
    [nome],
  );

  return rows[0];
}

export async function setMateriaActive(idMateria, ativa) {
  const { rows } = await db.query(
    `
      UPDATE materias
      SET ativa = $1
      WHERE id_materia = $2
      RETURNING id_materia AS id, nome, ativa
    `,
    [ativa, idMateria],
  );

  return rows[0] || null;
}

export async function getAdminUsuarios() {
  const { rows } = await db.query(
    `
      SELECT
        u.id_usuario AS id,
        u.nome,
        u.email,
        u.tipo_usuario AS "tipoUsuario",
        u.administrador,
        u.suspenso,
        c.foto_perfil_path AS "fotoPerfilPath"
      FROM usuario u
      LEFT JOIN usuario_configuracao c ON c.usuario_id = u.id_usuario
      ORDER BY u.nome
    `,
  );

  return rows;
}

export async function promoteAdminUser(idUsuario) {
  return withTransaction(async (connection) => {
    await lockAdminChanges(connection);
    const { rows } = await connection.query(
      `
        UPDATE usuario
        SET administrador = TRUE
        WHERE id_usuario = $1
          AND suspenso = FALSE
        RETURNING
          id_usuario AS id,
          nome,
          email,
          tipo_usuario AS "tipoUsuario",
          administrador,
          suspenso
      `,
      [idUsuario],
    );

    return rows[0] || null;
  });
}

export async function setUsuarioSuspension(idUsuario, suspenso, idAdministrador) {
  return withTransaction(async (connection) => {
    await lockAdminChanges(connection);
    const { rows } = await connection.query(
      `
        SELECT
          id_usuario AS id,
          nome,
          email,
          tipo_usuario AS "tipoUsuario",
          administrador,
          suspenso
        FROM usuario
        WHERE id_usuario = $1
        FOR UPDATE
      `,
      [idUsuario],
    );
    const usuario = rows[0];

    if (!usuario) {
      return null;
    }

    let administradoresAtivos = 0;

    if (suspenso && usuario.administrador && !usuario.suspenso) {
      const { rows: totalAdministradores } = await connection.query(
        `
          SELECT COUNT(*)::integer AS total
          FROM usuario
          WHERE administrador = TRUE
            AND suspenso = FALSE
        `,
      );

      administradoresAtivos = totalAdministradores[0].total;
    }

    const erroPolitica = validarSuspensaoUsuario({
      idUsuario: Number(idUsuario),
      idAdministrador,
      administrador: usuario.administrador,
      suspenso: usuario.suspenso,
      suspender: suspenso,
      administradoresAtivos,
    });

    if (erroPolitica) {
      return { erro: erroPolitica };
    }

    const { rows: atualizados } = await connection.query(
      `
        UPDATE usuario
        SET suspenso = $1
        WHERE id_usuario = $2
        RETURNING
          id_usuario AS id,
          nome,
          email,
          tipo_usuario AS "tipoUsuario",
          administrador,
          suspenso
      `,
      [suspenso, idUsuario],
    );

    return atualizados[0];
  });
}

export async function deleteAdminUser(idUsuario, idAdministrador) {
  return withTransaction(async (connection) => {
    await lockAdminChanges(connection);
    const { rows } = await connection.query(
      `
        SELECT
          id_usuario AS id,
          nome,
          email,
          tipo_usuario AS "tipoUsuario",
          administrador,
          suspenso
        FROM usuario
        WHERE id_usuario = $1
        FOR UPDATE
      `,
      [idUsuario],
    );
    const usuario = rows[0];

    if (!usuario) {
      return null;
    }

    const { rows: totalAdministradores } = await connection.query(`
      SELECT COUNT(*)::integer AS total
      FROM usuario
      WHERE administrador = TRUE
        AND suspenso = FALSE
    `);
    const erroPolitica = validarExclusaoUsuario({
      idUsuario: Number(idUsuario),
      idAdministrador,
      administrador: usuario.administrador,
      suspenso: usuario.suspenso,
      administradoresAtivos: totalAdministradores[0].total,
    });

    if (erroPolitica) {
      return { erro: erroPolitica };
    }

    if (usuario.tipoUsuario === "monitor") {
      const { rows: arquivos } = await connection.query(
        `
          SELECT material.storage_path AS caminho
          FROM monitor_material AS material
          JOIN monitor ON monitor.id_monitor = material.monitor_id
          WHERE monitor.usuario_id = $1
            AND material.storage_path IS NOT NULL
        `,
        [idUsuario],
      );
      const { rows: fotos } = await connection.query(
        `
          SELECT foto_perfil_path AS caminho
          FROM usuario_configuracao
          WHERE usuario_id = $1
            AND foto_perfil_path IS NOT NULL
        `,
        [idUsuario],
      );
      await removerArquivosMaterial([
        ...arquivos.map((arquivo) => arquivo.caminho),
        ...fotos.map((foto) => foto.caminho),
      ]);
    } else {
      const { rows: fotos } = await connection.query(
        `
          SELECT foto_perfil_path AS caminho
          FROM usuario_configuracao
          WHERE usuario_id = $1
            AND foto_perfil_path IS NOT NULL
        `,
        [idUsuario],
      );
      await removerArquivosMaterial(fotos.map((foto) => foto.caminho));
    }

    await connection.query("DELETE FROM usuario WHERE id_usuario = $1", [
      idUsuario,
    ]);

    return usuario;
  });
}

export async function getAdminRelatorios() {
  const [{ rows: resumo }, { rows: materias }] = await Promise.all([
    db.query(`
      SELECT
        COUNT(*)::integer AS usuarios,
        COUNT(*) FILTER (WHERE tipo_usuario = 'aluno')::integer AS alunos,
        COUNT(*) FILTER (WHERE tipo_usuario = 'monitor')::integer AS monitores,
        COUNT(*) FILTER (WHERE administrador = TRUE)::integer AS administradores,
        COUNT(*) FILTER (WHERE suspenso = TRUE)::integer AS usuariosSuspensos,
        COUNT(*) FILTER (WHERE suspenso = FALSE)::integer AS usuariosAtivos
      FROM usuario
    `),
    db.query(`
      SELECT
        COUNT(*) FILTER (WHERE ativa = TRUE)::integer AS materiasAtivas,
        COUNT(*) FILTER (WHERE ativa = FALSE)::integer AS materiasInativas
      FROM materias
    `),
  ]);
  const [
    { rows: aulas },
    { rows: avaliacoes },
    { rows: monitoresPorMateria },
  ] = await Promise.all([
    db.query(`
      SELECT
        COUNT(*) FILTER (WHERE data_hora >= now())::integer AS agendadas,
        COUNT(*)::integer AS total
      FROM calendario
    `),
    db.query(`
      SELECT
        COUNT(*)::integer AS total,
        COALESCE(ROUND(AVG(nota)::numeric, 2), 0) AS media
      FROM monitor_review
    `),
    db.query(`
      SELECT
        ma.id_materia AS id,
        ma.nome,
        COUNT(DISTINCT mm.monitor_id)::integer AS monitores
      FROM materias ma
      LEFT JOIN monitor_materias mm ON mm.materia_id = ma.id_materia
      WHERE ma.ativa = TRUE
      GROUP BY ma.id_materia, ma.nome
      ORDER BY lower(ma.nome)
    `),
  ]);

  return {
    ...resumo[0],
    ...materias[0],
    aulasAgendadas: aulas[0].agendadas,
    aulasTotal: aulas[0].total,
    avaliacoes: avaliacoes[0].total,
    mediaAvaliacoes: Number(avaliacoes[0].media),
    monitoresPorMateria,
  };
}
