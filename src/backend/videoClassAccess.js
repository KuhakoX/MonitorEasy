export function podeEntrarNaVideoaula({ usuarioId, tipoUsuario, monitorId, inscrito }) {
  if (usuarioId === monitorId && tipoUsuario === "monitor") {
    return true;
  }

  return tipoUsuario === "aluno" && inscrito === true;
}
