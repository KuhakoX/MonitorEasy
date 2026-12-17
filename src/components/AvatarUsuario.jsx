import "./AvatarUsuario.css";

function AvatarUsuario({ nome, className = "" }) {
  const inicial = nome?.trim().charAt(0).toLocaleUpperCase("pt-BR") || "?";

  return (
    <span className={`avatar-usuario ${className}`} aria-hidden="true">
      {inicial}
    </span>
  );
}

export default AvatarUsuario;
