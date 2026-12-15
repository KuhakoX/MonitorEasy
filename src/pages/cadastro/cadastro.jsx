import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Header from "../../components/Header";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import "./cadastro.css";

const estadoInicial = {
  email: "",
  senha: "",
};

function Cadastro() {
  const location = useLocation();
  const navigate = useNavigate();
  const [formulario, setFormulario] = useState(estadoInicial);
  const [mensagem, setMensagem] = useState(location.state?.mensagem || "");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  function atualizarCampo(event) {
    const { name, value } = event.target;

    setFormulario((valoresAtuais) => ({
      ...valoresAtuais,
      [name]: value,
    }));
  }

  async function enviarFormulario(event) {
    event.preventDefault();
    setErro("");
    setMensagem("");

    if (!formulario.email || !formulario.senha) {
      setErro("Preencha o e-mail e a senha.");
      return;
    }

    try {
      setEnviando(true);

      const resposta = await apiFetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formulario),
      });

      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível entrar.");
      }

      localStorage.setItem("usuarioLogado", JSON.stringify(resultado.usuario));
      setMensagem(resultado.message || "Login realizado com sucesso.");
      navigate(location.state?.origem || "/");
    } catch (error) {
      setErro(error.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="cadastro-page">
      <Header />

      <main className="cadastro-main">
        <section className="cadastro-panel">
          <div className="cadastro-copy">
            <span>Monitor Easy</span>
            <h2>Bem-vindo de volta</h2>
            <p>
              Acesse a plataforma para encontrar monitores, acompanhar aulas e
              organizar seus estudos em um só lugar.
            </p>
          </div>

          <form className="cadastro-form" onSubmit={enviarFormulario}>
            <div className="cadastro-form-header">
              <h2>Entrar</h2>
            </div>

            <div className="cadastro-field">
              <label htmlFor="email">E-mail</label>
              <input
                id="email"
                name="email"
                type="email"
                value={formulario.email}
                onChange={atualizarCampo}
                placeholder="seu@email.com"
                required
                autoComplete="email"
              />
            </div>

            <div className="cadastro-field">
              <label htmlFor="senha">Senha</label>
              <input
                id="senha"
                name="senha"
                type="password"
                value={formulario.senha}
                onChange={atualizarCampo}
                placeholder="Sua senha"
                required
                autoComplete="current-password"
              />
            </div>

            {erro && <div className="cadastro-alert erro">{erro}</div>}
            {mensagem && <div className="cadastro-alert sucesso">{mensagem}</div>}

            <button
              className="cadastro-submit"
              type="submit"
              disabled={enviando}
            >
              {enviando ? "Aguarde..." : "Entrar"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default Cadastro;
