import express from "express";

import {
  buscarMonitor,
  buscarSessao,
  baixarMaterialMonitor,
  buscarConfiguracoesUsuario,
  criarUploadFotoPerfil,
  confirmarUploadFotoPerfil,
  excluirFotoPerfil,
  cadastrarAulaMonitor,
  cadastroPublicoDesativado,
  confirmarMaterialMonitor,
  criarAvaliacaoMonitor,
  criarMaterialMonitor,
  editarAulaMonitor,
  editarAvaliacaoMonitor,
  excluirAvaliacaoMonitor,
  excluirAulaMonitor,
  excluirMaterialMonitor,
  loginUsuario,
  listarMaterias,
  listarAvaliacoesMonitor,
  logoutUsuario,
  listarMateriaisMonitor,
  salvarConfiguracoesUsuario,
  trocarSenhaUsuario,
  listarAulasMonitor,
  listarMonitores,
  listarUsuarios,
} from "../controller/usuarioController.js";
import {
  adicionarMateria,
  alterarStatusMateria,
  alterarSuspensaoUsuario,
  buscarRelatoriosAdministrativos,
  listarMateriasAdministrativas,
  listarUsuariosAdministrativos,
  adicionarUsuarioAdministrativo,
  excluirUsuarioAdministrativo,
  promoverAdministrador,
} from "../controller/adminController.js";
import {
  cancelarInscricaoAula,
  criarTokenVideoaula,
  inscreverAlunoNaAula,
} from "../controller/videoClassController.js";
import {
  exigirAdministrador,
  exigirAutenticacao,
  verificarOrigem,
} from "../backend/auth.js";

const router = express.Router();

router.post("/cadastro", cadastroPublicoDesativado);
router.post("/login", verificarOrigem, loginUsuario);
router.get("/session", exigirAutenticacao, buscarSessao);
router.post("/logout", verificarOrigem, logoutUsuario);
router.get("/usuarios/:id/configuracoes", exigirAutenticacao, buscarConfiguracoesUsuario);
router.post(
  "/usuarios/:id/foto-perfil",
  verificarOrigem,
  exigirAutenticacao,
  criarUploadFotoPerfil,
);
router.post(
  "/usuarios/:id/foto-perfil/:uploadId/confirm",
  verificarOrigem,
  exigirAutenticacao,
  confirmarUploadFotoPerfil,
);
router.delete(
  "/usuarios/:id/foto-perfil",
  verificarOrigem,
  exigirAutenticacao,
  excluirFotoPerfil,
);
router.put(
  "/usuarios/:id/configuracoes",
  verificarOrigem,
  exigirAutenticacao,
  salvarConfiguracoesUsuario,
);
router.patch(
  "/usuarios/:id/senha",
  verificarOrigem,
  exigirAutenticacao,
  trocarSenhaUsuario,
);
router.get("/usuarios", listarUsuarios);
router.get("/monitores", listarMonitores);
router.get("/materias", listarMaterias);
router.get("/monitores/:id", buscarMonitor);
router.get(
  "/admin/materias",
  exigirAutenticacao,
  exigirAdministrador,
  listarMateriasAdministrativas,
);
router.post(
  "/admin/materias",
  verificarOrigem,
  exigirAutenticacao,
  exigirAdministrador,
  adicionarMateria,
);
router.patch(
  "/admin/materias/:id",
  verificarOrigem,
  exigirAutenticacao,
  exigirAdministrador,
  alterarStatusMateria,
);
router.get(
  "/admin/usuarios",
  exigirAutenticacao,
  exigirAdministrador,
  listarUsuariosAdministrativos,
);
router.post(
  "/admin/usuarios",
  verificarOrigem,
  exigirAutenticacao,
  exigirAdministrador,
  adicionarUsuarioAdministrativo,
);
router.patch(
  "/admin/usuarios/:id/administrador",
  verificarOrigem,
  exigirAutenticacao,
  exigirAdministrador,
  promoverAdministrador,
);
router.patch(
  "/admin/usuarios/:id/suspensao",
  verificarOrigem,
  exigirAutenticacao,
  exigirAdministrador,
  alterarSuspensaoUsuario,
);
router.delete(
  "/admin/usuarios/:id",
  verificarOrigem,
  exigirAutenticacao,
  exigirAdministrador,
  excluirUsuarioAdministrativo,
);
router.get(
  "/admin/relatorios",
  exigirAutenticacao,
  exigirAdministrador,
  buscarRelatoriosAdministrativos,
);
router.get("/monitores/:id/aulas", exigirAutenticacao, listarAulasMonitor);
router.post(
  "/monitores/:id/aulas/:aulaId/inscricoes",
  verificarOrigem,
  exigirAutenticacao,
  inscreverAlunoNaAula,
);
router.delete(
  "/monitores/:id/aulas/:aulaId/inscricoes",
  verificarOrigem,
  exigirAutenticacao,
  cancelarInscricaoAula,
);
router.post(
  "/aulas/:id/video-token",
  verificarOrigem,
  exigirAutenticacao,
  criarTokenVideoaula,
);
router.get(
  "/monitores/:id/materiais",
  exigirAutenticacao,
  listarMateriaisMonitor,
);
router.post(
  "/monitores/:id/materiais",
  verificarOrigem,
  exigirAutenticacao,
  criarMaterialMonitor,
);
router.post(
  "/monitores/:id/materiais/:materialId/confirm",
  verificarOrigem,
  exigirAutenticacao,
  confirmarMaterialMonitor,
);
router.get(
  "/monitores/:id/materiais/:materialId/download",
  exigirAutenticacao,
  baixarMaterialMonitor,
);
router.delete(
  "/monitores/:id/materiais/:materialId",
  verificarOrigem,
  exigirAutenticacao,
  excluirMaterialMonitor,
);
router.get(
  "/monitores/:id/avaliacoes",
  exigirAutenticacao,
  listarAvaliacoesMonitor,
);
router.post(
  "/monitores/:id/avaliacoes",
  verificarOrigem,
  exigirAutenticacao,
  criarAvaliacaoMonitor,
);
router.put(
  "/monitores/:id/avaliacoes/:avaliacaoId",
  verificarOrigem,
  exigirAutenticacao,
  editarAvaliacaoMonitor,
);
router.delete(
  "/monitores/:id/avaliacoes/:avaliacaoId",
  verificarOrigem,
  exigirAutenticacao,
  excluirAvaliacaoMonitor,
);
router.post(
  "/monitores/:id/aulas",
  verificarOrigem,
  exigirAutenticacao,
  cadastrarAulaMonitor,
);
router.put(
  "/monitores/:id/aulas/:aulaId",
  verificarOrigem,
  exigirAutenticacao,
  editarAulaMonitor,
);
router.delete(
  "/monitores/:id/aulas/:aulaId",
  verificarOrigem,
  exigirAutenticacao,
  excluirAulaMonitor,
);

export default router;
