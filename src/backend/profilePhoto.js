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
