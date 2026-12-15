import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header";
import FotoPerfil from "../../components/FotoPerfil";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import "./Configuracoes.css";

function buscarUsuarioLogado() {
  try {
    return JSON.parse(localStorage.getItem("usuarioLogado") || "null");
  } catch {
    localStorage.removeItem("usuarioLogado");
    return null;
  }
}

function Configuracoes() {
  const navigate = useNavigate();
  const [usuarioLogado] = useState(buscarUsuarioLogado);
  const [formulario, setFormulario] = useState({
    nome: "",
    biografia: "",
    materias: [],
  });
  const [materiasDisponiveis, setMateriasDisponiveis] = useState([]);
  const [materiaSelecionadaId, setMateriaSelecionadaId] = useState("");
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [trocaSenhaAberta, setTrocaSenhaAberta] = useState(false);
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [configuracoesCarregadas, setConfiguracoesCarregadas] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [erroSenha, setErroSenha] = useState("");
  const [mensagemSenha, setMensagemSenha] = useState("");
  const [fotoEmAtualizacao, setFotoEmAtualizacao] = useState(false);
  const [erroFotoPerfil, setErroFotoPerfil] = useState("");
  const [mensagemFotoPerfil, setMensagemFotoPerfil] = useState("");
  const ehMonitor =
    formulario.tipoUsuario?.trim().toLowerCase() === "monitor";

  useEffect(() => {
    if (!usuarioLogado?.id) {
      navigate("/login", {
        state: { mensagem: "Entre na sua conta para acessar as configurações." },
      });
      return undefined;
    }

    let componenteAtivo = true;

    Promise.all([
      apiFetch(`/api/usuarios/${usuarioLogado.id}/configuracoes`),
      apiFetch("/api/materias"),
    ])
      .then(async ([respostaConfiguracoes, respostaMaterias]) => {
        const [dados, materias] = await Promise.all([
          lerRespostaApi(respostaConfiguracoes),
          lerRespostaApi(respostaMaterias),
        ]);

        if (!respostaConfiguracoes.ok) {
          throw new Error(dados.error || "Não foi possível carregar suas configurações.");
        }

        if (!respostaMaterias.ok) {
          throw new Error(materias.error || "Não foi possível carregar as matérias.");
        }

        return { dados, materias };
      })
      .then(({ dados, materias }) => {
        if (componenteAtivo) {
          setFormulario({
            nome: dados.nome || "",
            email: dados.email || "",
            tipoUsuario: dados.tipoUsuario || "",
            biografia: dados.biografia || "",
            materias: dados.materias || [],
            fotoPerfil: dados.fotoPerfil || null,
          });
          setMateriasDisponiveis(materias);
          setConfiguracoesCarregadas(true);
        }
      })
      .catch((error) => {
        if (componenteAtivo) {
          setErro(error.message);
        }
      })
      .finally(() => {
        if (componenteAtivo) {
          setCarregando(false);
        }
      });

    return () => {
      componenteAtivo = false;
    };
  }, [navigate, usuarioLogado]);

  function atualizarCampo(event) {
    const { name, value } = event.target;
    setFormulario((atual) => ({ ...atual, [name]: value }));
  }

  function adicionarMateria(event) {
    event.preventDefault();
    const materia = materiasDisponiveis.find(
      (item) => item.id === Number(materiaSelecionadaId),
    );

    if (!materia) {
      return;
    }

    if (formulario.materias.length >= 30) {
      setErro("Você pode cadastrar até 30 matérias.");
      return;
    }

    if (
      !formulario.materias.some(
        (selecionada) => selecionada.id === materia.id,
      )
    ) {
      setFormulario((atual) => ({
        ...atual,
        materias: [...atual.materias, materia],
      }));
    }

    setMateriaSelecionadaId("");
  }

  function removerMateria(materiaRemovidaId) {
    setFormulario((atual) => ({
      ...atual,
      materias: atual.materias.filter(
        (materia) => materia.id !== materiaRemovidaId,
      ),
    }));
  }

  async function atualizarFotoPerfil(event) {
    const arquivo = event.target.files?.[0];
    event.target.value = "";

    if (!arquivo) {
      return;
    }

    setErroFotoPerfil("");
    setMensagemFotoPerfil("");

    try {
      setFotoEmAtualizacao(true);
      const respostaUpload = await apiFetch(
        `/api/usuarios/${usuarioLogado.id}/foto-perfil`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: arquivo.name,
            contentType: arquivo.type,
            fileSize: arquivo.size,
          }),
        },
      );
      const upload = await lerRespostaApi(respostaUpload);

      if (!respostaUpload.ok) {
        throw new Error(upload.error || "Não foi possível iniciar o envio.");
      }

      const envioDireto = await fetch(upload.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": arquivo.type },
        body: arquivo,
      });

      if (!envioDireto.ok) {
        throw new Error("O envio da imagem falhou. Tente novamente.");
      }

      const respostaConfirmacao = await apiFetch(
        `/api/usuarios/${usuarioLogado.id}/foto-perfil/${upload.uploadId}/confirm`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType: arquivo.type }),
        },
      );
      const confirmacao = await lerRespostaApi(respostaConfirmacao);

      if (!respostaConfirmacao.ok) {
        throw new Error(
          confirmacao.error || "Não foi possível salvar a foto de perfil.",
        );
      }

      setFormulario((atual) => ({
        ...atual,
        fotoPerfil: confirmacao.fotoPerfil,
      }));
      window.dispatchEvent(new Event("usuario-atualizado"));
      setMensagemFotoPerfil(
        confirmacao.aviso || "Foto de perfil atualizada com sucesso.",
      );
    } catch (error) {
      setErroFotoPerfil(error.message);
    } finally {
      setFotoEmAtualizacao(false);
    }
  }

  async function removerFotoPerfil() {
    setErroFotoPerfil("");
    setMensagemFotoPerfil("");

    try {
      setFotoEmAtualizacao(true);
      const resposta = await apiFetch(
        `/api/usuarios/${usuarioLogado.id}/foto-perfil`,
        { method: "DELETE" },
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível remover a foto.");
      }

      setFormulario((atual) => ({ ...atual, fotoPerfil: null }));
      window.dispatchEvent(new Event("usuario-atualizado"));
      setMensagemFotoPerfil(resultado.aviso || "Foto de perfil removida.");
    } catch (error) {
      setErroFotoPerfil(error.message);
    } finally {
      setFotoEmAtualizacao(false);
    }
  }

  async function salvarConfiguracoes(event) {
    event.preventDefault();
    setErro("");
    setMensagem("");

    try {
      setSalvando(true);
      const dados = {
        nome: formulario.nome,
        biografia: formulario.biografia,
      };

      if (ehMonitor) {
        dados.materiaIds = formulario.materias.map((materia) => materia.id);
      }

      const resposta = await apiFetch(
        `/api/usuarios/${usuarioLogado.id}/configuracoes`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(dados),
        },
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível salvar as alterações.");
      }

      const usuarioAtualizado = { ...usuarioLogado, nome: formulario.nome.trim() };
      localStorage.setItem("usuarioLogado", JSON.stringify(usuarioAtualizado));
      window.dispatchEvent(new Event("usuario-atualizado"));
      setMensagem("Configurações salvas com sucesso.");
    } catch (error) {
      setErro(error.message);
    } finally {
      setSalvando(false);
    }
  }

  async function trocarSenha(event) {
    event.preventDefault();
    setErroSenha("");
    setMensagemSenha("");

    if (!senhaAtual || !novaSenha) {
      setErroSenha("Informe sua senha atual e a nova senha.");
      return;
    }

    if (novaSenha !== confirmarSenha) {
      setErroSenha("A nova senha e a confirmação não correspondem.");
      return;
    }

    if (senhaAtual === novaSenha) {
      setErroSenha("A nova senha deve ser diferente da senha atual.");
      return;
    }

    try {
      setSalvandoSenha(true);
      const resposta = await apiFetch(
        `/api/usuarios/${usuarioLogado.id}/senha`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ senhaAtual, novaSenha }),
        },
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível trocar sua senha.");
      }

      setSenhaAtual("");
      setNovaSenha("");
      setConfirmarSenha("");
      setTrocaSenhaAberta(false);
      setMensagemSenha("Senha alterada com sucesso.");
    } catch (error) {
      setErroSenha(error.message);
    } finally {
      setSalvandoSenha(false);
    }
  }

  return (
    <div className="configuracoes-page">
      <Header />

      <main className="configuracoes-main">
        <section className="configuracoes-heading">
          <span className="configuracoes-eyebrow">Sua conta</span>
          <h1>Configurações</h1>
          <p>
            {ehMonitor
              ? "Atualize seu perfil, suas matérias e o link das suas aulas."
              : "Mantenha seus dados pessoais atualizados."}
          </p>
        </section>

        {carregando && (
          <div className="configuracoes-feedback">Carregando configurações...</div>
        )}

        {!carregando && !configuracoesCarregadas && erro && (
          <div className="configuracoes-feedback configuracoes-erro" role="alert">
            {erro}
          </div>
        )}

        {!carregando && configuracoesCarregadas && (
          <section className="configuracoes-card">
            <div className="configuracoes-card-heading">
              <div>
                <h2>Dados do perfil</h2>
                <p>
                  Conta de {ehMonitor ? "monitor" : "aluno"} · {formulario.email}
                </p>
              </div>
              <span className="configuracoes-role">
                {ehMonitor ? "Monitor" : "Aluno"}
              </span>
            </div>

            <section className="configuracoes-photo-section">
              <FotoPerfil
                foto={formulario.fotoPerfil}
                nome={formulario.nome}
                className="configuracoes-photo-avatar"
              />
              <div className="configuracoes-photo-details">
                <h3>Foto de perfil</h3>
                <p>JPG, PNG ou WebP. Tamanho máximo: 5 MB.</p>
                <div className="configuracoes-photo-actions">
                  <label
                    className={`configuracoes-photo-button${fotoEmAtualizacao ? " configuracoes-photo-button-disabled" : ""}`}
                    htmlFor="fotoPerfil"
                    aria-disabled={fotoEmAtualizacao}
                  >
                    {fotoEmAtualizacao ? "Aguarde..." : "Alterar foto"}
                  </label>
                  {formulario.fotoPerfil && (
                    <button
                      className="configuracoes-photo-remove"
                      type="button"
                      onClick={removerFotoPerfil}
                      disabled={fotoEmAtualizacao}
                    >
                      Remover foto
                    </button>
                  )}
                  <input
                    id="fotoPerfil"
                    className="configuracoes-photo-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={atualizarFotoPerfil}
                    disabled={fotoEmAtualizacao}
                  />
                </div>
                {erroFotoPerfil && (
                  <p className="configuracoes-photo-message configuracoes-photo-error" role="alert">
                    {erroFotoPerfil}
                  </p>
                )}
                {mensagemFotoPerfil && (
                  <p className="configuracoes-photo-message" role="status">
                    {mensagemFotoPerfil}
                  </p>
                )}
              </div>
            </section>

            <form onSubmit={salvarConfiguracoes}>
              <div className="configuracoes-grid">
                <div className="configuracoes-field">
                  <label htmlFor="nome">Nome de exibição</label>
                  <input
                    id="nome"
                    name="nome"
                    type="text"
                    value={formulario.nome}
                    onChange={atualizarCampo}
                    maxLength={100}
                    required
                  />
                </div>

                <div className="configuracoes-field configuracoes-field-wide">
                  <label htmlFor="biografia">Biografia</label>
                  <textarea
                    id="biografia"
                    name="biografia"
                    value={formulario.biografia}
                    onChange={atualizarCampo}
                    maxLength={2000}
                    rows={4}
                    placeholder="Conte um pouco sobre você."
                  />
                  <small>{formulario.biografia.length}/2000 caracteres</small>
                </div>

                {ehMonitor && (
                  <>
                    <div className="configuracoes-field configuracoes-field-wide">
                      <label htmlFor="materiaNova">
                        Matérias que você ensina
                      </label>
                      <div className="configuracoes-add-materia">
                        <select
                          id="materiaNova"
                          value={materiaSelecionadaId}
                          onChange={(event) =>
                            setMateriaSelecionadaId(event.target.value)
                          }
                        >
                          <option value="">Selecione uma matéria</option>
                          {materiasDisponiveis
                            .filter(
                              (materia) =>
                                !formulario.materias.some(
                                  (selecionada) =>
                                    selecionada.id === materia.id,
                                ),
                            )
                            .map((materia) => (
                              <option key={materia.id} value={materia.id}>
                                {materia.nome}
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={adicionarMateria}
                          disabled={!materiaSelecionadaId}
                        >
                          Adicionar matéria
                        </button>
                      </div>
                      <div className="configuracoes-materias">
                        {formulario.materias.length ? (
                          formulario.materias.map((materia) => (
                            <span
                              className="configuracoes-materia"
                              key={materia.id}
                            >
                              {materia.nome}
                              <button
                                type="button"
                                aria-label={`Remover matéria ${materia.nome}`}
                                onClick={() => removerMateria(materia.id)}
                              >
                                &times;
                              </button>
                            </span>
                          ))
                        ) : (
                          <p>Nenhuma matéria adicionada.</p>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {erro && (
                <div
                  className="configuracoes-feedback configuracoes-erro"
                  role="alert"
                >
                  {erro}
                </div>
              )}
              {mensagem && (
                <div
                  className="configuracoes-feedback configuracoes-sucesso"
                  role="status"
                >
                  {mensagem}
                </div>
              )}

              <div className="configuracoes-actions">
                <button
                  className="configuracoes-save"
                  type="submit"
                  disabled={salvando}
                >
                  {salvando ? "Salvando..." : "Salvar alterações"}
                </button>
              </div>
            </form>

            <section className="configuracoes-password-section">
              <div>
                <h3>Senha</h3>
                <p className="configuracoes-hint">
                  A senha só será alterada quando você iniciar este processo.
                </p>
              </div>

              {!trocaSenhaAberta && (
                <button
                  className="configuracoes-password-toggle"
                  type="button"
                  onClick={() => {
                    setErroSenha("");
                    setMensagemSenha("");
                    setTrocaSenhaAberta(true);
                  }}
                >
                  Trocar senha
                </button>
              )}

              {mensagemSenha && (
                <div
                  className="configuracoes-feedback configuracoes-sucesso"
                  role="status"
                >
                  {mensagemSenha}
                </div>
              )}

              {trocaSenhaAberta && (
                <form
                  className="configuracoes-password-form"
                  onSubmit={trocarSenha}
                >
                  <div className="configuracoes-grid">
                    <div className="configuracoes-field">
                      <label htmlFor="senhaAtual">Senha atual</label>
                      <input
                        id="senhaAtual"
                        type="password"
                        value={senhaAtual}
                        onChange={(event) => setSenhaAtual(event.target.value)}
                        autoComplete="current-password"
                        required
                      />
                    </div>

                    <div className="configuracoes-field">
                      <label htmlFor="novaSenha">Nova senha</label>
                      <input
                        id="novaSenha"
                        type="password"
                        value={novaSenha}
                        onChange={(event) => setNovaSenha(event.target.value)}
                        autoComplete="new-password"
                        required
                      />
                    </div>

                    <div className="configuracoes-field configuracoes-field-wide">
                      <label htmlFor="confirmarSenha">
                        Confirmar nova senha
                      </label>
                      <input
                        id="confirmarSenha"
                        type="password"
                        value={confirmarSenha}
                        onChange={(event) =>
                          setConfirmarSenha(event.target.value)
                        }
                        autoComplete="new-password"
                        required
                      />
                    </div>
                  </div>

                  {erroSenha && (
                    <div
                      className="configuracoes-feedback configuracoes-erro"
                      role="alert"
                    >
                      {erroSenha}
                    </div>
                  )}

                  <div className="configuracoes-password-actions">
                    <button
                      className="configuracoes-password-cancel"
                      type="button"
                      onClick={() => {
                        setSenhaAtual("");
                        setNovaSenha("");
                        setConfirmarSenha("");
                        setErroSenha("");
                        setTrocaSenhaAberta(false);
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      className="configuracoes-save"
                      type="submit"
                      disabled={salvandoSenha}
                    >
                      {salvandoSenha ? "Trocando..." : "Confirmar nova senha"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </section>
        )}
      </main>
    </div>
  );
}

export default Configuracoes;
