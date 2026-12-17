import {
  createAulaMonitor,
  deleteAulaMonitor,
  getAulasMonitor,
  alterarSenhaUsuario,
  atualizarConfiguracoesUsuario,
  atualizarFotoPerfilPath,
  getConfiguracoesUsuario,
  getMaterias,
  findUsuarioByEmail,
  getAllUsuarios,
  createMonitorMaterial,
  createMonitorReview,
  deleteMonitorMaterialRecord,
  deleteMonitorReview,
  getMonitorMaterial,
  getMonitorMaterialByProfile,
  getMonitorById,
  getMonitores,
  listMonitorMaterials,
  listMonitorReviews,
  markMonitorMaterialUploaded,
  updateMonitorReview,
  updateAulaMonitor,
  verifyPassword,
} from "../models/usuarioModel.js";
import { criarSessao, encerrarSessao } from "../backend/auth.js";
import {
  baixarConteudoMaterial,
  criarUrlDownloadMaterial,
  criarUrlUploadMaterial,
  criarUrlUploadFotoPerfil,
  criarUrlFotoPerfil,
  detalhesErroStorage,
  criarUrlPreviewMaterial,
  materialExiste,
  removerArquivoMaterial,
} from "../backend/storage.js";
import {
  TAMANHO_MAXIMO_MATERIAL,
  validarAssinaturaArquivo,
  validarConteudoMaterial,
  validarDadosArquivo,
} from "../backend/materialValidation.js";
import {
  TAMANHO_MAXIMO_FOTO_PERFIL,
  validarArquivoFotoPerfil,
  validarDadosFotoPerfil,
} from "../backend/profilePhotoValidation.js";
import {
  incluirUrlFotoPerfil,
  incluirUrlFotoPerfilOpcional,
} from "../backend/profilePhoto.js";
import { randomUUID } from "node:crypto";

function materialPublico(material) {
  const dadosPublicos = { ...material };
  delete dadosPublicos.storagePath;
  delete dadosPublicos.monitorId;
  delete dadosPublicos.arquivoEnviado;
  return dadosPublicos;
}

async function validarPerfilMonitor(req, res) {
  if (!validarIdUsuario(req.params.id)) {
    res.status(400).json({ error: "Monitor inválido." });
    return false;
  }

  const monitor = await getMonitorById(req.params.id);

  if (!monitor) {
    res.status(404).json({ error: "Monitor não encontrado." });
    return false;
  }

  return true;
}

function validarIdUsuario(id) {
  return /^\d+$/.test(id) && Number(id) > 0;
}

function validarDonoDaConta(req, res) {
  if (!validarIdUsuario(req.params.id)) {
    res.status(400).json({ error: "Usuário inválido." });
    return false;
  }

  if (Number(req.params.id) !== req.usuario.id) {
    res.status(403).json({ error: "Você só pode alterar sua própria conta." });
    return false;
  }

  return true;
}

export function cadastroPublicoDesativado(req, res) {
  return res.status(410).json({
    error:
      "O cadastro público está desativado. Peça a um administrador para criar sua conta.",
  });
}

export async function buscarConfiguracoesUsuario(req, res) {
  try {
    if (!validarDonoDaConta(req, res)) {
      return;
    }

    const configuracoes = await getConfiguracoesUsuario(req.params.id);

    if (!configuracoes) {
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    return res.status(200).json(await incluirUrlFotoPerfil(configuracoes));
  } catch (error) {
    console.error("Erro ao buscar configuracoes do usuario:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

export async function criarUploadFotoPerfil(req, res) {
  try {
    if (!validarDonoDaConta(req, res)) {
      return;
    }

    const dadosArquivo = validarDadosFotoPerfil(req.body);

    if (!dadosArquivo) {
      return res.status(400).json({
        error: "Envie uma imagem JPG, PNG ou WebP de até 5 MB.",
      });
    }

    const extensao =
      dadosArquivo.contentType === "image/jpeg"
        ? ".jpg"
        : dadosArquivo.contentType === "image/png"
          ? ".png"
          : ".webp";
    const uploadId = randomUUID();
    const storagePath = `profile-photos/${req.usuario.id}/${uploadId}${extensao}`;
    const signedUrl = await criarUrlUploadFotoPerfil(storagePath);

    return res.status(201).json({
      uploadId,
      signedUrl,
      maxFileSize: TAMANHO_MAXIMO_FOTO_PERFIL,
    });
  } catch (error) {
    console.error(
      `Erro ao preparar envio da foto de perfil: ${detalhesErroStorage(error)}`,
    );

    return res.status(500).json({
      error: "Não foi possível iniciar o envio da foto de perfil.",
    });
  }
}

export async function confirmarUploadFotoPerfil(req, res) {
  try {
    if (!validarDonoDaConta(req, res)) {
      return;
    }

    const contentType = req.body?.contentType;
    const { uploadId } = req.params;

    if (
      typeof uploadId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        uploadId,
      ) ||
      !["image/jpeg", "image/png", "image/webp"].includes(contentType)
    ) {
      return res.status(400).json({ error: "Envie uma imagem válida." });
    }

    const extensao = contentType === "image/jpeg"
      ? ".jpg"
      : contentType === "image/png"
        ? ".png"
        : ".webp";
    const storagePath = `profile-photos/${req.usuario.id}/${uploadId}${extensao}`;

    if (!(await materialExiste(storagePath))) {
      return res.status(400).json({ error: "A imagem ainda não foi enviada." });
    }

    const conteudo = await baixarConteudoMaterial(storagePath);

    if (!validarArquivoFotoPerfil(conteudo, contentType)) {
      await removerArquivoMaterial(storagePath);
      return res.status(400).json({
        error: "O arquivo enviado não é uma imagem válida ou excede 5 MB.",
      });
    }

    const fotoPerfil = await criarUrlFotoPerfil(storagePath);
    const resultado = await atualizarFotoPerfilPath(
      req.usuario.id,
      storagePath,
    );

    if (!resultado.encontrado) {
      await removerArquivoMaterial(storagePath);
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    let aviso;

    if (resultado.fotoAnterior && resultado.fotoAnterior !== storagePath) {
      try {
        await removerArquivoMaterial(resultado.fotoAnterior);
      } catch (error) {
        console.error(
          `Erro ao limpar a foto de perfil anterior: ${detalhesErroStorage(error)}`,
        );
        aviso =
          "A foto foi atualizada, mas não foi possível remover o arquivo anterior.";
      }
    }

    return res.status(200).json({ fotoPerfil, aviso });
  } catch (error) {
    console.error(
      `Erro ao confirmar foto de perfil: ${detalhesErroStorage(error)}`,
    );

    return res.status(500).json({
      error: "Não foi possível salvar a foto de perfil.",
    });
  }
}

export async function excluirFotoPerfil(req, res) {
  try {
    if (!validarDonoDaConta(req, res)) {
      return;
    }

    const resultado = await atualizarFotoPerfilPath(req.usuario.id, null);

    if (!resultado.encontrado) {
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    let aviso;

    if (resultado.fotoAnterior) {
      try {
        await removerArquivoMaterial(resultado.fotoAnterior);
      } catch (error) {
        console.error(
          `Erro ao remover arquivo da foto de perfil: ${detalhesErroStorage(error)}`,
        );
        aviso =
          "A foto foi removida do perfil, mas não foi possível limpar o arquivo.";
      }
    }

    return res.status(200).json({ fotoPerfil: null, aviso });
  } catch (error) {
    console.error(
      `Erro ao remover foto de perfil: ${detalhesErroStorage(error)}`,
    );

    return res.status(500).json({
      error: "Não foi possível remover a foto de perfil.",
    });
  }
}

export async function salvarConfiguracoesUsuario(req, res) {
  try {
    const { nome, biografia, materiaIds } = req.body;

    if (!validarDonoDaConta(req, res)) {
      return;
    }

    if (
      typeof nome !== "string" ||
      !nome.trim() ||
      nome.trim().length > 100 ||
      typeof biografia !== "string" ||
      biografia.length > 2000
    ) {
      return res.status(400).json({
        error: "Confira o nome e a biografia informados.",
      });
    }

    if (
      materiaIds !== undefined &&
      (!Array.isArray(materiaIds) ||
        materiaIds.length > 30 ||
        materiaIds.some(
          (materiaId) =>
            !Number.isSafeInteger(materiaId) ||
            materiaId < 1 ||
            materiaId > 2147483647,
        ))
    ) {
      return res.status(400).json({ error: "Confira a lista de matérias." });
    }

    if (
      req.usuario.tipoUsuario === "monitor" &&
      !Array.isArray(materiaIds)
    ) {
      return res.status(400).json({ error: "Selecione matérias do catálogo." });
    }

    const resultado = await atualizarConfiguracoesUsuario(req.params.id, {
      nome: nome.trim(),
      biografia: biografia.trim(),
      materiaIds,
    });

    if (resultado.materiasInvalidas) {
      return res.status(400).json({
        error: "Uma ou mais matérias não estão mais disponíveis para seleção.",
      });
    }

    if (!resultado.encontrado) {
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    return res.status(200).json({ message: "Configuracoes salvas." });
  } catch (error) {
    console.error("Erro ao salvar configuracoes do usuario:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

export async function trocarSenhaUsuario(req, res) {
  try {
    const { senhaAtual, novaSenha } = req.body;

    if (!validarDonoDaConta(req, res)) {
      return;
    }

    if (
      typeof senhaAtual !== "string" ||
      !senhaAtual ||
      typeof novaSenha !== "string" ||
      !novaSenha.trim()
    ) {
      return res.status(400).json({
        error: "Informe a senha atual e a nova senha.",
      });
    }

    if (senhaAtual === novaSenha) {
      return res.status(400).json({
        error: "A nova senha deve ser diferente da senha atual.",
      });
    }

    const resultado = await alterarSenhaUsuario(
      req.params.id,
      senhaAtual,
      novaSenha,
    );

    if (!resultado.encontrado) {
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    if (resultado.senhaInvalida) {
      return res.status(401).json({ error: "A senha atual está incorreta." });
    }

    return res.status(200).json({ message: "Senha alterada com sucesso." });
  } catch (error) {
    console.error("Erro ao trocar senha do usuario:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

export async function loginUsuario(req, res) {
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({
        error: "Preencha o e-mail e a senha.",
      });
    }

    const usuario = await findUsuarioByEmail(email);

    if (!usuario) {
      return res.status(404).json({
        error: "Usuário não encontrado.",
      });
    }

    if (!(await verifyPassword(senha, usuario.senha))) {
      return res.status(401).json({
        error: "Email ou senha incorretos.",
      });
    }

    if (usuario.suspenso) {
      encerrarSessao(res);
      return res.status(403).json({
        error: "Sua conta está suspensa. Entre em contato com a administração.",
      });
    }

    criarSessao(res, usuario.id);

    return res.status(200).json({
      message: "Login realizado com sucesso!",
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        tipoUsuario: usuario.tipoUsuario,
        administrador: usuario.administrador,
      },
    });
  } catch (error) {
    console.error("Erro ao fazer login:", error);

    let mensagemErro = "Erro interno no servidor.";

    if (
      error.message === "SESSION_SECRET deve ter pelo menos 32 caracteres." ||
      error.message === "Defina SESSION_SECRET ou DATABASE_URL para assinar a sessao."
    ) {
      mensagemErro =
        "A sessão de login não está configurada. Defina SESSION_SECRET com pelo menos 32 caracteres.";
    } else if (
      error.message === "SESSION_COOKIE_SAME_SITE deve ser Lax, Strict ou None."
    ) {
      mensagemErro =
        "A configuração SESSION_COOKIE_SAME_SITE deve ser Lax, Strict ou None.";
    }

    return res.status(500).json({
      error: mensagemErro,
    });
  }
}

export async function buscarSessao(req, res) {
  try {
    return res
      .status(200)
      .json({ usuario: await incluirUrlFotoPerfil(req.usuario) });
  } catch (error) {
    console.error(
      `Erro ao carregar foto de perfil na sessão: ${detalhesErroStorage(error)}`,
    );
    return res.status(500).json({ error: "Não foi possível carregar a sessão." });
  }
}

export async function logoutUsuario(req, res) {
  encerrarSessao(res);
  return res.status(200).json({ message: "Sessão encerrada." });
}

export async function listarUsuarios(req, res) {
  try {
    const usuarios = await getAllUsuarios();

    return res.status(200).json(usuarios);
  } catch (error) {
    console.error("Erro ao listar usuarios:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

export async function listarMonitores(req, res) {
  try {
    const materiaId = req.query.materiaId;

    if (
      materiaId !== undefined &&
      (!/^\d+$/.test(materiaId) ||
        !Number.isSafeInteger(Number(materiaId)) ||
        Number(materiaId) < 1 ||
        Number(materiaId) > 2147483647)
    ) {
      return res.status(400).json({ error: "Matéria inválida." });
    }

    const monitores = await getMonitores(
      materiaId === undefined ? undefined : Number(materiaId),
    );

    const monitoresPublicos = await Promise.all(
      monitores.map((monitor) =>
        incluirUrlFotoPerfilOpcional(monitor, (error) =>
          console.error(
            `Erro ao gerar URL da foto do monitor ${monitor.id}: ${detalhesErroStorage(error)}`,
          ),
        ),
      ),
    );

    return res.status(200).json(monitoresPublicos);
  } catch (error) {
    console.error("Erro ao listar monitores:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

export async function listarMaterias(req, res) {
  try {
    const materias = await getMaterias();

    return res.status(200).json(materias);
  } catch (error) {
    console.error("Erro ao listar materias:", error);

    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

export async function buscarMonitor(req, res) {
  try {
    const monitor = await getMonitorById(req.params.id);

    if (!monitor) {
      return res.status(404).json({
        error: "Monitor não encontrado.",
      });
    }

    return res.status(200).json(await incluirUrlFotoPerfil(monitor));
  } catch (error) {
    console.error("Erro ao buscar monitor:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

export async function listarAulasMonitor(req, res) {
  try {
    if (!validarIdUsuario(req.params.id)) {
      return res.status(400).json({ error: "Monitor inválido." });
    }

    const aulas = await getAulasMonitor(req.params.id, req.usuario.id);

    return res.status(200).json(aulas);
  } catch (error) {
    console.error("Erro ao listar aulas:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

function validarDataHora(data, hora) {
  if (
    typeof data !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data) ||
    Number.isNaN(Date.parse(`${data}T00:00:00Z`)) ||
    new Date(`${data}T00:00:00Z`).toISOString().slice(0, 10) !== data ||
    typeof hora !== "string" ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hora)
  ) {
    return false;
  }

  return true;
}

function validarConteudoAula(titulo, descricao) {
  return (
    typeof titulo === "string" &&
    Boolean(titulo.trim()) &&
    titulo.trim().length <= 200 &&
    typeof descricao === "string" &&
    Boolean(descricao.trim()) &&
    descricao.trim().length <= 2000
  );
}

function validarLimiteAlunos(limiteAlunos) {
  return (
    Number.isSafeInteger(limiteAlunos) &&
    limiteAlunos > 0 &&
    limiteAlunos <= 2147483647
  );
}

async function verificarDonoDoPerfil(req, res) {
  if (req.usuario.tipoUsuario.trim().toLowerCase() !== "monitor") {
    res.status(403).json({ error: "Somente o monitor pode gerenciar as aulas." });
    return false;
  }

  if (!validarIdUsuario(req.params.id)) {
    res.status(400).json({ error: "Monitor inválido." });
    return false;
  }

  if (Number(req.params.id) !== req.usuario.id) {
    res.status(403).json({ error: "Você só pode gerenciar as aulas do seu perfil." });
    return false;
  }

  const monitor = await getMonitorById(req.params.id);

  if (!monitor) {
    res.status(404).json({ error: "Monitor não encontrado." });
    return false;
  }

  return true;
}

export async function cadastrarAulaMonitor(req, res) {
  try {
    const { data, hora, titulo, descricao, limiteAlunos } = req.body;

    if (!(await verificarDonoDoPerfil(req, res))) {
      return;
    }

    if (
      !validarDataHora(data, hora) ||
      !validarConteudoAula(titulo, descricao) ||
      !validarLimiteAlunos(limiteAlunos)
    ) {
      return res.status(400).json({
        error: "Informe uma data, um horário, um título, uma descrição e um limite de alunos válidos.",
      });
    }

    const aulaCriada = await createAulaMonitor(
      req.params.id,
      data,
      hora,
      titulo.trim(),
      descricao.trim(),
      limiteAlunos,
    );

    if (!aulaCriada) {
      return res.status(400).json({
        error: "Este monitor ainda não possui uma agenda configurada.",
      });
    }

    const aulas = await getAulasMonitor(req.params.id, req.usuario.id);

    return res.status(201).json(aulas);
  } catch (error) {
    console.error("Erro ao cadastrar aula:", error);

    return res.status(500).json({
      error: "Erro interno no servidor.",
    });
  }
}

export async function editarAulaMonitor(req, res) {
  try {
    const { data, hora, titulo, descricao, limiteAlunos } = req.body;

    if (!(await verificarDonoDoPerfil(req, res))) {
      return;
    }

    if (!validarIdUsuario(req.params.aulaId)) {
      return res.status(400).json({ error: "Aula inválida." });
    }

    if (
      !validarDataHora(data, hora) ||
      !validarConteudoAula(titulo, descricao) ||
      !validarLimiteAlunos(limiteAlunos)
    ) {
      return res.status(400).json({
        error: "Informe uma data, um horário, um título, uma descrição e um limite de alunos válidos.",
      });
    }

    const aulaAtualizada = await updateAulaMonitor(
      req.params.aulaId,
      req.usuario.id,
      data,
      hora,
      titulo.trim(),
      descricao.trim(),
      limiteAlunos,
    );

    if (aulaAtualizada?.limiteInsuficiente) {
      return res.status(409).json({
        error: "O limite não pode ser menor que o número de alunos inscritos.",
      });
    }

    if (!aulaAtualizada) {
      return res.status(404).json({ error: "Aula não encontrada." });
    }

    return res.status(200).json(await getAulasMonitor(req.params.id));
  } catch (error) {
    console.error("Erro ao editar aula:", error);

    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

export async function excluirAulaMonitor(req, res) {
  try {
    if (!(await verificarDonoDoPerfil(req, res))) {
      return;
    }

    if (!validarIdUsuario(req.params.aulaId)) {
      return res.status(400).json({ error: "Aula invalida." });
    }

    const aulaExcluida = await deleteAulaMonitor(
      req.params.aulaId,
      req.usuario.id,
    );

    if (!aulaExcluida) {
      return res.status(404).json({ error: "Aula não encontrada." });
    }

    return res.status(200).json(await getAulasMonitor(req.params.id));
  } catch (error) {
    console.error("Erro ao excluir aula:", error);

    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

export async function listarMateriaisMonitor(req, res) {
  try {
    if (!(await validarPerfilMonitor(req, res))) {
      return;
    }

    return res.status(200).json(await listMonitorMaterials(req.params.id));
  } catch (error) {
    console.error("Erro ao listar materiais do monitor:", error);

    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

export async function criarMaterialMonitor(req, res) {
  let materialCriado;

  try {
    if (!(await verificarDonoDoPerfil(req, res))) {
      return;
    }

    const {
      titulo,
      descricao = "",
      fileName,
      contentType,
      fileSize,
    } = req.body || {};

    if (!validarConteudoMaterial(titulo, descricao)) {
      return res.status(400).json({
        error: "Informe um título e uma descrição válidos (até 2.000 caracteres).",
      });
    }

    const temArquivo =
      fileName !== undefined || contentType !== undefined || fileSize !== undefined;
    let nomeSeguro = null;

    if (temArquivo) {
      nomeSeguro = validarDadosArquivo({ fileName, contentType, fileSize });

      if (!nomeSeguro) {
        return res.status(400).json({
          error:
            "Arquivo inválido. Envie um PDF, uma imagem ou um documento permitido com até 10 MB.",
        });
      }
    } else if (!descricao.trim()) {
      return res.status(400).json({
        error: "Um aviso sem arquivo precisa de uma descrição.",
      });
    }

    const storagePath = nomeSeguro
      ? `${req.usuario.id}/${randomUUID()}-${nomeSeguro}`
      : null;
    try {
      materialCriado = await createMonitorMaterial(req.params.id, {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        storagePath,
        fileName: nomeSeguro,
        contentType: nomeSeguro ? contentType : null,
        fileSize: nomeSeguro ? fileSize : null,
      });
    } catch (error) {
      console.error("Erro ao registrar metadados do material:", error);
      return res.status(500).json({
        error: "Não foi possível registrar o material no banco de dados.",
      });
    }

    if (!materialCriado) {
      return res.status(404).json({ error: "Perfil de monitor não encontrado." });
    }

    if (!storagePath) {
      return res.status(201).json(materialPublico(materialCriado));
    }

    try {
      const signedUrl = await criarUrlUploadMaterial(storagePath);
      return res.status(201).json({
        material: materialPublico(materialCriado),
        signedUrl,
      });
    } catch (error) {
      try {
        await deleteMonitorMaterialRecord(materialCriado.id, req.usuario.id);
      } catch (cleanupError) {
        console.error(
          "Erro ao remover metadados apos falha ao preparar o upload:",
          cleanupError,
        );
      }

      const detalheStorage = detalhesErroStorage(error);
      console.error(
        "Erro ao gerar URL assinada para upload de material:",
        detalheStorage,
      );
      const erroConfiguracao =
        typeof error?.message === "string" &&
        (error.message.includes("SUPABASE_URL") ||
          error.message.includes("SUPABASE_SERVICE_ROLE_KEY"));

      return res.status(502).json({
        error: erroConfiguracao
          ? error.message
          : `Não foi possível preparar o envio no Supabase Storage. Detalhe: ${detalheStorage}`,
      });
    }
  } catch (error) {
    console.error("Erro ao criar material do monitor:", error);

    return res.status(500).json({
      error:
        typeof error.message === "string" &&
        (error.message.includes("SUPABASE_URL") ||
          error.message.includes("SUPABASE_SERVICE_ROLE_KEY"))
          ? error.message
          : "Não foi possível criar o material.",
    });
  }
}

export async function confirmarMaterialMonitor(req, res) {
  try {
    if (!(await verificarDonoDoPerfil(req, res))) {
      return;
    }

    if (!validarIdUsuario(req.params.materialId)) {
      return res.status(400).json({ error: "Material inválido." });
    }

    const material = await getMonitorMaterial(
      req.params.materialId,
      req.usuario.id,
    );

    if (!material || !material.storagePath) {
      return res.status(404).json({ error: "Material não encontrado." });
    }

    if (!material.arquivoEnviado) {
      if (!(await materialExiste(material.storagePath))) {
        return res.status(400).json({ error: "O arquivo ainda não foi enviado." });
      }

      const conteudo = await baixarConteudoMaterial(material.storagePath);

      if (
        conteudo.length !== Number(material.tamanhoBytes) ||
        conteudo.length > TAMANHO_MAXIMO_MATERIAL ||
        !validarAssinaturaArquivo(conteudo, material.contentType)
      ) {
        return res.status(400).json({
          error: "O conteúdo do arquivo não corresponde ao tipo informado.",
        });
      }
    }

    const confirmado = await markMonitorMaterialUploaded(
      req.params.materialId,
      req.usuario.id,
    );

    if (!confirmado) {
      return res.status(404).json({ error: "Material não encontrado." });
    }

    return res.status(200).json(materialPublico(confirmado));
  } catch (error) {
    console.error("Erro ao confirmar arquivo do material:", error);

    return res.status(500).json({ error: "Não foi possível confirmar o arquivo." });
  }
}

export async function excluirMaterialMonitor(req, res) {
  try {
    if (!(await verificarDonoDoPerfil(req, res))) {
      return;
    }

    if (!validarIdUsuario(req.params.materialId)) {
      return res.status(400).json({ error: "Material inválido." });
    }

    const material = await getMonitorMaterial(
      req.params.materialId,
      req.usuario.id,
    );

    if (!material) {
      return res.status(404).json({ error: "Material não encontrado." });
    }

    if (
      material.storagePath &&
      (await materialExiste(material.storagePath))
    ) {
      await removerArquivoMaterial(material.storagePath);
    }

    const removido = await deleteMonitorMaterialRecord(
      material.id,
      req.usuario.id,
    );

    if (!removido) {
      return res.status(404).json({ error: "Material não encontrado." });
    }

    return res.status(200).json({ message: "Material removido." });
  } catch (error) {
    console.error("Erro ao excluir material do monitor:", error);

    return res.status(500).json({ error: "Não foi possível remover o material." });
  }
}

export async function baixarMaterialMonitor(req, res) {
  try {
    if (!(await validarPerfilMonitor(req, res))) {
      return;
    }

    if (!validarIdUsuario(req.params.materialId)) {
      return res.status(400).json({ error: "Material inválido." });
    }

    const material = await getMonitorMaterialByProfile(
      req.params.materialId,
      req.params.id,
    );

    if (!material || !material.storagePath) {
      return res.status(404).json({ error: "Arquivo não encontrado." });
    }

    const url =
      req.query.inline === "true"
        ? await criarUrlPreviewMaterial(material.storagePath)
        : await criarUrlDownloadMaterial(material.storagePath);
    return res.status(200).json({ url });
  } catch (error) {
    console.error("Erro ao preparar download de material:", error);

    return res.status(500).json({ error: "Não foi possível acessar o arquivo." });
  }
}

export async function listarAvaliacoesMonitor(req, res) {
  try {
    if (!(await validarPerfilMonitor(req, res))) {
      return;
    }

    return res
      .status(200)
      .json(await listMonitorReviews(req.params.id, req.usuario.id));
  } catch (error) {
    console.error("Erro ao listar avaliacoes do monitor:", error);

    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

function validarAvaliacao(nota, comentario) {
  return (
    Number.isInteger(nota) &&
    nota >= 1 &&
    nota <= 5 &&
    typeof comentario === "string" &&
    comentario.length <= 2000
  );
}

export async function criarAvaliacaoMonitor(req, res) {
  try {
    if (!(await validarPerfilMonitor(req, res))) {
      return;
    }

    const { nota, comentario = "" } = req.body || {};

    if (!validarAvaliacao(nota, comentario)) {
      return res.status(400).json({
        error: "A nota deve ser de 1 a 5 e o comentário deve ter até 2.000 caracteres.",
      });
    }

    await createMonitorReview(
      req.params.id,
      req.usuario.id,
      nota,
      comentario.trim(),
    );

    return res
      .status(201)
      .json(await listMonitorReviews(req.params.id, req.usuario.id));
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        error: "Você já avaliou este monitor. Edite sua avaliação existente.",
      });
    }

    console.error("Erro ao criar avaliacao do monitor:", error);
    return res.status(500).json({ error: "Não foi possível publicar a avaliação." });
  }
}

export async function editarAvaliacaoMonitor(req, res) {
  try {
    if (!(await validarPerfilMonitor(req, res))) {
      return;
    }

    if (!validarIdUsuario(req.params.avaliacaoId)) {
      return res.status(400).json({ error: "Avaliação inválida." });
    }

    const { nota, comentario = "" } = req.body || {};

    if (!validarAvaliacao(nota, comentario)) {
      return res.status(400).json({
        error: "A nota deve ser de 1 a 5 e o comentário deve ter até 2.000 caracteres.",
      });
    }

    const atualizada = await updateMonitorReview(
      req.params.avaliacaoId,
      req.params.id,
      req.usuario.id,
      nota,
      comentario.trim(),
    );

    if (!atualizada) {
      return res.status(404).json({
        error: "Avaliação não encontrada ou não pertence à sua conta.",
      });
    }

    return res
      .status(200)
      .json(await listMonitorReviews(req.params.id, req.usuario.id));
  } catch (error) {
    console.error("Erro ao editar avaliacao do monitor:", error);
    return res.status(500).json({ error: "Não foi possível editar a avaliação." });
  }
}

export async function excluirAvaliacaoMonitor(req, res) {
  try {
    if (!(await validarPerfilMonitor(req, res))) {
      return;
    }

    if (!validarIdUsuario(req.params.avaliacaoId)) {
      return res.status(400).json({ error: "Avaliação inválida." });
    }

    const moderador =
      req.usuario.tipoUsuario.trim().toLowerCase() === "monitor" &&
      Number(req.usuario.id) === Number(req.params.id);
    const removida = await deleteMonitorReview(
      req.params.avaliacaoId,
      req.params.id,
      req.usuario.id,
      moderador,
    );

    if (!removida) {
      return res.status(404).json({
        error: "Avaliação não encontrada ou sem permissão para removê-la.",
      });
    }

    return res
      .status(200)
      .json(await listMonitorReviews(req.params.id, req.usuario.id));
  } catch (error) {
    console.error("Erro ao excluir avaliacao do monitor:", error);
    return res.status(500).json({ error: "Não foi possível remover a avaliação." });
  }
}
