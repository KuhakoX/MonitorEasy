import {
  getAdminRelatorios,
  getAdminUsuarios,
  promoteAdminUser,
  setMateriaActive,
  setUsuarioSuspension,
  createMateria,
} from "../models/adminModel.js";
import { getMaterias } from "../models/usuarioModel.js";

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
      error: "Informe um nome de materia valido (ate 100 caracteres).",
    });
  }

  try {
    const materia = await createMateria(nome.trim());
    return res.status(201).json(materia);
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Esta materia ja esta cadastrada." });
    }

    console.error("Erro ao adicionar materia:", error);
    return res.status(500).json({ error: "Nao foi possivel adicionar a materia." });
  }
}

export async function alterarStatusMateria(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Materia invalida." });
  }

  const { ativa } = req.body || {};

  if (typeof ativa !== "boolean") {
    return res.status(400).json({ error: "Informe se a materia esta ativa." });
  }

  try {
    const materia = await setMateriaActive(Number(req.params.id), ativa);

    if (!materia) {
      return res.status(404).json({ error: "Materia nao encontrada." });
    }

    return res.status(200).json(materia);
  } catch (error) {
    console.error("Erro ao alterar status da materia:", error);
    return res.status(500).json({ error: "Nao foi possivel atualizar a materia." });
  }
}

export async function listarUsuariosAdministrativos(req, res) {
  try {
    return res.status(200).json(await getAdminUsuarios());
  } catch (error) {
    console.error("Erro ao listar usuarios administrativos:", error);
    return res.status(500).json({ error: "Erro interno no servidor." });
  }
}

export async function promoverAdministrador(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Usuario invalido." });
  }

  try {
    const usuario = await promoteAdminUser(Number(req.params.id));

    if (!usuario) {
      return res.status(404).json({
        error: "Usuario nao encontrado ou esta suspenso.",
      });
    }

    return res.status(200).json(usuario);
  } catch (error) {
    console.error("Erro ao promover administrador:", error);
    return res.status(500).json({ error: "Nao foi possivel promover o usuario." });
  }
}

export async function alterarSuspensaoUsuario(req, res) {
  if (!validarId(req.params.id)) {
    return res.status(400).json({ error: "Usuario invalido." });
  }

  const { suspenso } = req.body || {};

  if (typeof suspenso !== "boolean") {
    return res.status(400).json({ error: "Informe o status de suspensao." });
  }

  try {
    const usuario = await setUsuarioSuspension(
      Number(req.params.id),
      suspenso,
      req.usuario.id,
    );

    if (!usuario) {
      return res.status(404).json({ error: "Usuario nao encontrado." });
    }

    if (usuario.erro === "propria-conta") {
      return res.status(400).json({
        error: "Voce nao pode suspender sua propria conta.",
      });
    }

    if (usuario.erro === "ultimo-administrador") {
      return res.status(409).json({
        error: "Nao e possivel suspender o ultimo administrador ativo.",
      });
    }

    return res.status(200).json(usuario);
  } catch (error) {
    console.error("Erro ao alterar suspensao do usuario:", error);
    return res.status(500).json({ error: "Nao foi possivel atualizar o usuario." });
  }
}

export async function buscarRelatoriosAdministrativos(req, res) {
  try {
    return res.status(200).json(await getAdminRelatorios());
  } catch (error) {
    console.error("Erro ao carregar relatorios administrativos:", error);
    return res.status(500).json({ error: "Nao foi possivel carregar os relatorios." });
  }
}
