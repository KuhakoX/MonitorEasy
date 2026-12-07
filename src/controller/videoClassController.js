import { AccessToken, TrackSource } from "livekit-server-sdk";
import {
  cancelStudentRegistration,
  getLessonAccess,
  registerStudentForLesson,
} from "../models/videoClassModel.js";
import { podeEntrarNaVideoaula } from "../backend/videoClassAccess.js";

function validarId(id) {
  const numero = Number(id);
  return /^\d+$/.test(id) && Number.isSafeInteger(numero) && numero > 0;
}

function validarAluno(req, res) {
  if (req.usuario.tipoUsuario !== "aluno") {
    res.status(403).json({ error: "Somente alunos podem reservar vagas nesta aula." });
    return false;
  }

  return true;
}

export async function inscreverAlunoNaAula(req, res) {
  if (!validarId(req.params.id) || !validarId(req.params.aulaId)) {
    return res.status(400).json({ error: "Aula invalida." });
  }

  if (!validarAluno(req, res)) {
    return;
  }

  try {
    const resultado = await registerStudentForLesson(
      Number(req.params.aulaId),
      Number(req.params.id),
      req.usuario.id,
    );

    if (!resultado) {
      return res.status(404).json({ error: "Aula nao encontrada." });
    }

    if (resultado.erro === "aula-iniciada") {
      return res.status(409).json({
        error: "As inscricoes foram encerradas porque a aula ja comecou.",
      });
    }

    if (resultado.erro === "aula-lotada") {
      return res.status(409).json({ error: "Esta aula ja atingiu o limite de alunos." });
    }

    return res.status(200).json(resultado);
  } catch (error) {
    console.error("Erro ao inscrever aluno na aula:", error);
    return res.status(500).json({ error: "Nao foi possivel reservar a vaga." });
  }
}

export async function cancelarInscricaoAula(req, res) {
  if (!validarId(req.params.id) || !validarId(req.params.aulaId)) {
    return res.status(400).json({ error: "Aula invalida." });
  }

  if (!validarAluno(req, res)) {
    return;
  }

  try {
    const resultado = await cancelStudentRegistration(
      Number(req.params.aulaId),
      Number(req.params.id),
      req.usuario.id,
    );

    if (!resultado) {
      return res.status(404).json({ error: "Aula nao encontrada." });
    }

    if (resultado.erro === "aula-iniciada") {
      return res.status(409).json({
        error: "A inscricao nao pode ser cancelada depois do inicio da aula.",
      });
    }

    if (!resultado.inscrito) {
      return res.status(404).json({ error: "Voce nao esta inscrito nesta aula." });
    }

    return res.status(200).json(resultado);
  } catch (error) {
    console.error("Erro ao cancelar inscricao da aula:", error);
    return res.status(500).json({ error: "Nao foi possivel cancelar a inscricao." });
  }
}

export async function criarTokenVideoaula(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Aula invalida." });
  }

  try {
    const aula = await getLessonAccess(Number(req.params.id), req.usuario.id);

    if (!aula) {
      return res.status(404).json({ error: "Aula nao encontrada." });
    }

    if (
      !podeEntrarNaVideoaula({
        usuarioId: req.usuario.id,
        tipoUsuario: req.usuario.tipoUsuario,
        monitorId: aula.monitorId,
        inscrito: aula.inscrito,
      })
    ) {
      return res.status(403).json({
        error: "Somente o monitor responsavel e os alunos inscritos podem entrar.",
      });
    }

    const livekitUrl = process.env.LIVEKIT_URL?.trim();
    const livekitApiKey = process.env.LIVEKIT_API_KEY?.trim();
    const livekitApiSecret = process.env.LIVEKIT_API_SECRET?.trim();

    if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
      return res.status(503).json({
        error:
          "Videoaulas indisponiveis. Configure LIVEKIT_URL, LIVEKIT_API_KEY e LIVEKIT_API_SECRET no backend.",
      });
    }

    let urlValida;
    try {
      urlValida = new URL(livekitUrl);
    } catch {
      return res.status(503).json({ error: "LIVEKIT_URL nao e uma URL valida." });
    }

    if (!["wss:", "ws:"].includes(urlValida.protocol)) {
      return res.status(503).json({
        error: "LIVEKIT_URL deve usar o protocolo wss:// ou ws://.",
      });
    }

    const sala = `monitoreasy-aula-${aula.id}`;
    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: String(req.usuario.id),
      name: req.usuario.nome,
      ttl: "2h",
    });
    token.addGrant({
      roomJoin: true,
      room: sala,
      canPublish: true,
      canPublishSources: [
        TrackSource.CAMERA,
        TrackSource.MICROPHONE,
        TrackSource.SCREEN_SHARE,
      ],
      canPublishData: true,
      canSubscribe: true,
    });

    return res.status(200).json({
      url: livekitUrl,
      token: await token.toJwt(),
      aula: {
        id: aula.id,
        monitorId: aula.monitorId,
        titulo: aula.titulo,
        monitorNome: aula.monitorNome,
      },
    });
  } catch (error) {
    console.error("Erro ao gerar token da videoaula:", error);

    if (
      error.code === "42P01" &&
      error.message?.includes("calendario_participante")
    ) {
      return res.status(503).json({
        error:
          "A estrutura de inscricoes ainda nao foi criada no Supabase. Aplique as migracoes com npx supabase db push.",
      });
    }

    return res.status(500).json({ error: "Nao foi possivel entrar na videoaula." });
  }
}
