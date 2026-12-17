import { criarUrlFotoPerfil } from "./storage.js";

export async function incluirUrlFotoPerfil(
  dados,
  gerarUrl = criarUrlFotoPerfil,
) {
  const { fotoPerfilPath, ...dadosPublicos } = dados;

  return {
    ...dadosPublicos,
    fotoPerfil: fotoPerfilPath
      ? await gerarUrl(fotoPerfilPath)
      : null,
  };
}

export async function incluirUrlFotoPerfilOpcional(
  dados,
  aoFalhar,
  gerarUrl = criarUrlFotoPerfil,
) {
  try {
    return await incluirUrlFotoPerfil(dados, gerarUrl);
  } catch (error) {
    if (!dados.fotoPerfilPath) {
      throw error;
    }

    aoFalhar(error);
    const dadosPublicos = { ...dados };
    delete dadosPublicos.fotoPerfilPath;

    return {
      ...dadosPublicos,
      fotoPerfil: null,
      fotoPerfilIndisponivel: true,
    };
  }
}
