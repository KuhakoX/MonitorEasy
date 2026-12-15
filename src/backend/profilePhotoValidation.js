import {
  limparNomeArquivo,
  validarAssinaturaArquivo,
} from "./materialValidation.js";

export const TAMANHO_MAXIMO_FOTO_PERFIL = 5 * 1024 * 1024;

const EXTENSOES_POR_TIPO = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export function validarDadosFotoPerfil(dados = {}) {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    return null;
  }

  const { fileName, contentType, fileSize } = dados;
  const nomeSeguro = limparNomeArquivo(fileName);
  const extensao = nomeSeguro.slice(nomeSeguro.lastIndexOf(".")).toLowerCase();
  const extensoesPermitidas = EXTENSOES_POR_TIPO[contentType];

  if (
    !nomeSeguro ||
    !extensoesPermitidas?.includes(extensao) ||
    !Number.isSafeInteger(fileSize) ||
    fileSize <= 0 ||
    fileSize > TAMANHO_MAXIMO_FOTO_PERFIL
  ) {
    return null;
  }

  return { fileName: nomeSeguro, contentType, fileSize };
}

export function validarArquivoFotoPerfil(buffer, contentType) {
  return (
    EXTENSOES_POR_TIPO[contentType] !== undefined &&
    Buffer.isBuffer(buffer) &&
    buffer.length > 0 &&
    buffer.length <= TAMANHO_MAXIMO_FOTO_PERFIL &&
    validarAssinaturaArquivo(buffer, contentType)
  );
}
