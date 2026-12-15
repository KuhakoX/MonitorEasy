export function exigirAdministrador(req, res, next) {
  if (req.usuario?.administrador !== true) {
    return res.status(403).json({
      error: "Você não tem permissão para acessar esta área.",
    });
  }

  return next();
}
