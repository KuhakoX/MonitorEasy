import {
  getAdminRelatorios,
  getAdminUsuarios,
  deleteAdminUser,
  promoteAdminUser,
  setMateriaActive,
  setUsuarioSuspension,
  createMateria,
} from "../models/adminModel.js";
import { createUsuario, getMaterias } from "../models/usuarioModel.js";
import { validarNovoUsuarioAdministrativo } from "../backend/adminUserValidation.js";
import { incluirUrlFotoPerfil } from "../backend/profilePhoto.js";

function validarId(id) {
  const valor = Number(id);

  return /^\d+$/.test(id) && Number.isSafeInteger(valor) && valor > 0 && valor <= 2147483647;
}

export async function listarMateriasAdministrativas(req, res) {
  try {
    return res.status(200).json(await getMaterias(true));
  } catch (error) {
    console.error("Erro ao listar materias administrativas:", error);
    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

export async function adicionarMateria(req, res) {
  const nome = req.body?.nome;

  if (typeof nome !== "string" || !nome.trim() || nome.trim().length > 100) {
    return res.status(400).json({
      error: "Informe um nome de matéria válido (até 100 caracteres).",
    });
  }

  try {
    const materia = await createMateria(nome.trim());
    return res.status(201).json(materia);
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Esta matéria já está cadastrada." });
    }

    console.error("Erro ao adicionar materia:", error);
    return res.status(500).json({ error: "Não foi possível adicionar a matéria." });
  }
}

export async function alterarStatusMateria(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Matéria inválida." });
  }

  const { ativa } = req.body || {};

  if (typeof ativa !== "boolean") {
    return res.status(400).json({ error: "Informe se a matéria está ativa." });
  }

  try {
    const materia = await setMateriaActive(Number(req.params.id), ativa);

    if (!materia) {
      return res.status(404).json({ error: "Matéria não encontrada." });
    }

    return res.status(200).json(materia);
  } catch (error) {
    console.error("Erro ao alterar status da materia:", error);
    return res.status(500).json({ error: "Não foi possível atualizar a matéria." });
  }
}

export async function listarUsuariosAdministrativos(req, res) {
  try {
    const usuarios = await getAdminUsuarios();
    const usuariosPublicos = await Promise.all(
      usuarios.map(incluirUrlFotoPerfil),
    );

    return res.status(200).json(usuariosPublicos);
  } catch (error) {
    console.error("Erro ao listar usuarios administrativos:", error);
    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

export async function adicionarUsuarioAdministrativo(req, res) {
  const validacao = validarNovoUsuarioAdministrativo(req.body);
  if (validacao.erro) {
    return res.status(400).json({ error: validacao.erro });
  }

  try {
    const usuario = await createUsuario(
      validacao.dados.nome,
      validacao.dados.email,
      validacao.dados.senha,
      validacao.dados.tipoUsuario,
    );

    if (!usuario) {
      return res.status(409).json({
        error: "Este endereço de e-mail já está cadastrado.",
      });
    }

    return res.status(201).json(usuario);
  } catch (error) {
    console.error("Erro ao cadastrar usuário administrativo:", error);
    return res.status(500).json({
      error: "Não foi possível cadastrar o usuário.",
    });
  }
}

export async function promoverAdministrador(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Usuário inválido." });
  }

  try {
    const usuario = await promoteAdminUser(Number(req.params.id));

    if (!usuario) {
      return res.status(404).json({
        error: "Usuário não encontrado ou está suspenso.",
      });
    }

    return res.status(200).json(usuario);
  } catch (error) {
    console.error("Erro ao promover administrador:", error);
    return res.status(500).json({ error: "Não foi possível promover o usuário." });
  }
}

export async function alterarSuspensaoUsuario(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Usuário inválido." });
  }

  const { suspenso } = req.body || {};

  if (typeof suspenso !== "boolean") {
    return res.status(400).json({ error: "Informe o status de suspensão." });
  }

  try {
    const usuario = await setUsuarioSuspension(
      Number(req.params.id),
      suspenso,
      req.usuario.id,
    );

    if (!usuario) {
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    if (usuario.erro === "propria-conta") {
      return res.status(400).json({
        error: "Você não pode suspender sua própria conta.",
      });
    }

    if (usuario.erro === "ultimo-administrador") {
      return res.status(409).json({
        error: "Não é possível suspender o último administrador ativo.",
      });
    }

    return res.status(200).json(usuario);
  } catch (error) {
    console.error("Erro ao alterar suspensao do usuario:", error);
    return res.status(500).json({ error: "Não foi possível atualizar o usuário." });
  }
}

export async function excluirUsuarioAdministrativo(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Usuário inválido." });
  }

  try {
    const usuario = await deleteAdminUser(Number(req.params.id), req.usuario.id);

    if (!usuario) {
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    if (usuario.erro === "propria-conta") {
      return res.status(400).json({
        error: "Você não pode excluir sua própria conta.",
      });
    }

    if (usuario.erro === "ultimo-administrador") {
      return res.status(409).json({
        error: "Não é possível excluir o último administrador ativo.",
      });
    }

    return res.status(200).json(usuario);
  } catch (error) {
    console.error("Erro ao excluir usuário administrativo:", error);
    return res.status(500).json({
      error: "Não foi possível excluir a conta. Nenhum dado foi removido.",
    });
  }
}

export async function buscarRelatoriosAdministrativos(req, res) {
  try {
    return res.status(200).json(await getAdminRelatorios());
  } catch (error) {
    console.error("Erro ao carregar relatorios administrativos:", error);
    return res.status(500).json({ error: "Não foi possível carregar os relatórios." });
  }
}
