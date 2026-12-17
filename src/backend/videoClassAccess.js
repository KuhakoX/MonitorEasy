export function podeEntrarNaVideoaula({ usuarioId }) {
  return Number.isSafeInteger(usuarioId) && usuarioId > 0;
}
