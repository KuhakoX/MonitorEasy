import db from "../backend/bd/db.js";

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

async function lockLesson(connection, idAula, idMonitor) {
  const { rows } = await connection.query(
    `
      SELECT
        ca.id_calendario AS id,
        ca.data_hora AS "dataHora",
        ca.limite_alunos AS "limiteAlunos"
      FROM calendario ca
      INNER JOIN monitor m ON m.id_monitor = ca.monitor_id
      WHERE ca.id_calendario = $1
        AND ($2::integer IS NULL OR m.usuario_id = $2)
      FOR UPDATE OF ca
    `,
    [idAula, idMonitor || null],
  );

  return rows[0] || null;
}

export async function registerStudentForLesson(idAula, idMonitor, idAluno) {
  return withTransaction(async (connection) => {
    const aula = await lockLesson(connection, idAula, idMonitor);

    if (!aula) {
      return null;
    }

    if (new Date(aula.dataHora).getTime() <= Date.now()) {
      return { erro: "aula-iniciada" };
    }

    const { rows: inscricoesAtuais } = await connection.query(
      `
        SELECT COUNT(*)::integer AS total
        FROM calendario_participante
        WHERE calendario_id = $1
      `,
      [idAula],
    );

    const { rows: inscricaoExistente } = await connection.query(
      `
        SELECT 1
        FROM calendario_participante
        WHERE calendario_id = $1 AND usuario_id = $2
      `,
      [idAula, idAluno],
    );

    if (inscricaoExistente.length > 0) {
      return {
        inscrito: true,
        alunosInscritos: inscricoesAtuais[0].total,
        limiteAlunos: aula.limiteAlunos,
      };
    }

    if (
      aula.limiteAlunos !== null &&
      inscricoesAtuais[0].total >= aula.limiteAlunos
    ) {
      return {
        erro: "aula-lotada",
        alunosInscritos: inscricoesAtuais[0].total,
        limiteAlunos: aula.limiteAlunos,
      };
    }

    await connection.query(
      `
        INSERT INTO calendario_participante (calendario_id, usuario_id)
        VALUES ($1, $2)
      `,
      [idAula, idAluno],
    );

    return {
      inscrito: true,
      alunosInscritos: inscricoesAtuais[0].total + 1,
      limiteAlunos: aula.limiteAlunos,
    };
  });
}

export async function cancelStudentRegistration(idAula, idMonitor, idAluno) {
  return withTransaction(async (connection) => {
    const aula = await lockLesson(connection, idAula, idMonitor);

    if (!aula) {
      return null;
    }

    if (new Date(aula.dataHora).getTime() <= Date.now()) {
      return { erro: "aula-iniciada" };
    }

    const { rows } = await connection.query(
      `
        DELETE FROM calendario_participante
        WHERE calendario_id = $1 AND usuario_id = $2
        RETURNING usuario_id
      `,
      [idAula, idAluno],
    );

    if (rows.length === 0) {
      return { inscrito: false };
    }

    const { rows: total } = await connection.query(
      `
        SELECT COUNT(*)::integer AS total
        FROM calendario_participante
        WHERE calendario_id = $1
      `,
      [idAula],
    );

    return { inscrito: false, alunosInscritos: total[0].total };
  });
}

export async function getLessonAccess(idAula, idUsuario) {
  const { rows } = await db.query(
    `
      SELECT
        ca.id_calendario AS id,
        ca.titulo,
        ca.data_hora AS "dataHora",
        dono.id_usuario AS "monitorId",
        dono.nome AS "monitorNome",
        dono.tipo_usuario AS "monitorTipo",
        EXISTS (
          SELECT 1
          FROM calendario_participante cp
          WHERE cp.calendario_id = ca.id_calendario
            AND cp.usuario_id = $2
        ) AS inscrito
      FROM calendario ca
      INNER JOIN monitor m ON m.id_monitor = ca.monitor_id
      INNER JOIN usuario dono ON dono.id_usuario = m.usuario_id
      WHERE ca.id_calendario = $1
      LIMIT 1
    `,
    [idAula, idUsuario],
  );

  return rows[0] || null;
}
