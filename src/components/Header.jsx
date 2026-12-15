import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFetch, lerRespostaApi } from "../lib/api";
import FotoPerfil from "./FotoPerfil";
import icone from "../assets/icone.png";
import "./Header.css";

function buscarUsuarioLogado() {
  const usuarioSalvo = localStorage.getItem("usuarioLogado");

  if (!usuarioSalvo) {
    return null;
  }

  try {
    return JSON.parse(usuarioSalvo);
  } catch {
    localStorage.removeItem("usuarioLogado");
    return null;
  }
}

function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const [usuarioLogado, setUsuarioLogado] = useState(buscarUsuarioLogado);
  const [fotoPerfil, setFotoPerfil] = useState(null);
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => {
    let componenteAtivo = true;

    async function atualizarUsuario() {
      const usuario = buscarUsuarioLogado();
      setUsuarioLogado(usuario);
      setFotoPerfil(null);

      if (!usuario?.id) {
        return;
      }

      try {
        const resposta = await apiFetch("/api/session");
        const resultado = await lerRespostaApi(resposta);

        if (!resposta.ok) {
          throw new Error(resultado.error || "Não foi possível carregar a foto.");
        }

        if (
          componenteAtivo &&
          Number(resultado.usuario?.id) === Number(usuario.id)
        ) {
          setFotoPerfil(resultado.usuario.fotoPerfil || null);
        }
      } catch (error) {
        console.error("Erro ao carregar foto no menu da conta:", error);
      }
    }

    atualizarUsuario();
    window.addEventListener("usuario-atualizado", atualizarUsuario);

    return () => {
      componenteAtivo = false;
      window.removeEventListener("usuario-atualizado", atualizarUsuario);
    };
  }, []);

  async function fazerLogout() {
    try {
      const resposta = await apiFetch("/api/logout", { method: "POST" });
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível encerrar a sessão.");
      }
    } catch (error) {
      window.alert(error.message);
      return;
    }

    localStorage.removeItem("usuarioLogado");
    setUsuarioLogado(null);
    setFotoPerfil(null);
    setMenuAberto(false);
    navigate("/");
  }

  const nomeUsuario = usuarioLogado?.nome?.split(" ")[0];

  return (
    <header className="header">
      <button className="header-brand" type="button" onClick={() => navigate("/")}>
        <img src={icone} alt="MonitorEasy" className="header-brand-icon" />
        <span className="header-logo">MonitorEasy</span>
      </button>

      {usuarioLogado ? (
        <div className="header-user-menu">
          <button
            className="header-user-button"
            type="button"
            title={usuarioLogado.email}
            aria-expanded={menuAberto}
            aria-controls="header-user-dropdown"
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            <FotoPerfil
              foto={fotoPerfil}
              nome={usuarioLogado.nome}
              className="header-user-icon"
            />
            <span>{nomeUsuario || usuarioLogado.email}</span>
          </button>

          {menuAberto && (
            <div className="header-user-dropdown" id="header-user-dropdown">
              {usuarioLogado.administrador && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuAberto(false);
                    navigate("/admin");
                  }}
                >
                  Administração
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuAberto(false);
                  navigate("/configuracoes");
                }}
              >
                Configurações
              </button>
              <button type="button" onClick={fazerLogout}>
                Sair
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          className="header-login-button"
          type="button"
          onClick={() => navigate("/login", { state: { origem: location.pathname } })}
        >
          Entrar
        </button>
      )}
    </header>
  );
}

export default Header;
