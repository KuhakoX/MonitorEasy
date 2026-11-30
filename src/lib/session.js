export function invalidarUsuarioLocalSeSessaoExpirada(status, armazenamento) {
  if (status !== 401 || !armazenamento.getItem("usuarioLogado")) {
    return false;
  }

  armazenamento.removeItem("usuarioLogado");
  return true;
}
