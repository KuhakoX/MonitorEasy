export function exigirAdministrador(req, res, next) {
  if (req.usuario?.administrador !== true) {
    return res.status(403).json({
      error: "Voce nao tem permissao para acessar esta area.",
    });
  }

  return next();
}
