const TIPOS_USUARIO = new Set(["aluno", "monitor"]);
const MAX_SENHA_BYTES = 72;

export function validarNovoUsuarioAdministrativo(dados) {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    return { erro: "Informe os dados da conta." };
  }

  const nome = typeof dados.nome === "string" ? dados.nome.trim() : "";
  const email = typeof dados.email === "string" ? dados.email.trim() : "";
  const senha = typeof dados.senha === "string" ? dados.senha : "";
  const tipoUsuario =
    typeof dados.tipoUsuario === "string"
      ? dados.tipoUsuario.trim().toLowerCase()
      : "";

  if (!nome || !email || !senha || !tipoUsuario) {
    return { erro: "Preencha todos os campos." };
  }

  if (nome.length > 100) {
    return { erro: "O nome deve ter até 100 caracteres." };
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return { erro: "Informe um endereço de e-mail válido." };
  }

  if (Buffer.byteLength(senha, "utf8") > MAX_SENHA_BYTES) {
    return {
      erro: "A senha deve ter no máximo 72 bytes para ser armazenada com segurança.",
    };
  }

  if (!TIPOS_USUARIO.has(tipoUsuario)) {
    return { erro: "Selecione um tipo de conta válido." };
  }

  return {
    dados: {
      nome,
      email,
      senha,
      tipoUsuario,
    },
  };
}
