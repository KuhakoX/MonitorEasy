export function validarSuspensaoUsuario({
  idUsuario,
  idAdministrador,
  administrador,
  suspenso,
  suspender,
  administradoresAtivos,
}) {
  if (suspender && idUsuario === idAdministrador) {
    return "propria-conta";
  }

  if (
    suspender &&
    !suspenso &&
    administrador &&
    administradoresAtivos <= 1
  ) {
    return "ultimo-administrador";
  }

  return null;
}
