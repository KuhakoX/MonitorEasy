import { useState } from "react";
import "./FotoPerfil.css";

function FotoPerfil({ foto, nome, className = "" }) {
  const [urlComErro, setUrlComErro] = useState("");
  const inicial = nome?.trim().charAt(0).toLocaleUpperCase("pt-BR") || "?";

  return (
    <span className={`foto-perfil ${className}`} aria-hidden="true">
      {foto && foto !== urlComErro ? (
        <img src={foto} alt="" onError={() => setUrlComErro(foto)} />
      ) : (
        inicial
      )}
    </span>
  );
}

export default FotoPerfil;
