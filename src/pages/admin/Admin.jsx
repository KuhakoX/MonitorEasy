import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header";
import FotoPerfil from "../../components/FotoPerfil";
import RatingStars from "../../components/RatingStars";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import "./Admin.css";

const secoes = [
  { id: "relatorios", label: "Relatórios" },
  { id: "materias", label: "Matérias" },
  { id: "usuarios", label: "Usuários" },
];

const formularioInicial = {
  nome: "",
  email: "",
  senha: "",
  tipoUsuario: "aluno",
};

function Admin() {
  const navigate = useNavigate();
  const [secao, setSecao] = useState("relatorios");
  const [usuarioAtual, setUsuarioAtual] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [materias, setMaterias] = useState([]);
  const [relatorios, setRelatorios] = useState(null);
  const [nomeMateria, setNomeMateria] = useState("");
  const [buscaUsuario, setBuscaUsuario] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [mutacao, setMutacao] = useState("");
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [acessoNegado, setAcessoNegado] = useState(false);
  const [recarregar, setRecarregar] = useState(0);
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [formularioUsuario, setFormularioUsuario] = useState(formularioInicial);
  const [erroCadastro, setErroCadastro] = useState("");
  const dialogRef = useRef(null);

  useEffect(() => {
    let componenteAtivo = true;

    async function carregarDados() {
      try {
        const respostaSessao = await apiFetch("/api/session");
        const sessao = await lerRespostaApi(respostaSessao);

        if (!respostaSessao.ok) {
          navigate("/login", {
            state: { mensagem: "Entre na sua conta para acessar a administração." },
          });
          return;
        }

        if (!sessao.usuario.administrador) {
          if (componenteAtivo) {
            setAcessoNegado(true);
          }
          return;
        }

        const caminhos = [
          "/api/admin/usuarios",
          "/api/admin/materias",
          "/api/admin/relatorios",
        ];
        const respostas = await Promise.all(caminhos.map((caminho) => apiFetch(caminho)));
        const resultados = await Promise.all(respostas.map(lerRespostaApi));
        const falha = respostas.findIndex((resposta) => !resposta.ok);

        if (falha !== -1) {
          throw new Error(
            resultados[falha].error || "Não foi possível carregar os dados administrativos.",
          );
        }

        if (componenteAtivo) {
          setUsuarioAtual(sessao.usuario);
          setUsuarios(resultados[0]);
          setMaterias(resultados[1]);
          setRelatorios(resultados[2]);
          setErro("");
        }
      } catch (error) {
        if (componenteAtivo) {
          setErro(error.message);
        }
      } finally {
        if (componenteAtivo) {
          setCarregando(false);
        }
      }
    }

    carregarDados();

    return () => {
      componenteAtivo = false;
    };
  }, [navigate, recarregar]);

  useEffect(() => {
    if (!cadastroAberto) {
      return undefined;
    }

    const elementoAnterior = document.activeElement;
    const overflowAnterior = document.body.style.overflow;
    const primeiroCampo = dialogRef.current?.querySelector("input");
    primeiroCampo?.focus();
    document.body.style.overflow = "hidden";

    function tratarTecla(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (mutacao !== "novo-usuario") {
          setCadastroAberto(false);
        }
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) {
        return;
      }

      const elementosFocaveis = [
        ...dialogRef.current.querySelectorAll(
          "button:not(:disabled), input:not(:disabled), select:not(:disabled)",
        ),
      ];
      const primeiro = elementosFocaveis[0];
      const ultimo = elementosFocaveis[elementosFocaveis.length - 1];
      if (event.shiftKey && document.activeElement === primeiro) {
        event.preventDefault();
        ultimo?.focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault();
        primeiro?.focus();
      }
    }

    document.addEventListener("keydown", tratarTecla);
    return () => {
      document.removeEventListener("keydown", tratarTecla);
      document.body.style.overflow = overflowAnterior;
      elementoAnterior?.focus?.();
    };
  }, [cadastroAberto, mutacao]);

  async function enviarMutacao(chave, caminho, metodo, corpo) {
    setErro("");
    setMensagem("");
    setMutacao(chave);

    try {
      const resposta = await apiFetch(caminho, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        ...(corpo ? { body: JSON.stringify(corpo) } : {}),
      });
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível concluir a operação.");
      }

      return resultado;
    } catch (error) {
      setErro(error.message);
      return null;
    } finally {
      setMutacao("");
    }
  }

  async function adicionarMateria(event) {
    event.preventDefault();
    const nome = nomeMateria.trim();

    if (!nome) {
      setErro("Informe o nome da matéria.");
      return;
    }

    const materia = await enviarMutacao(
      "nova-materia",
      "/api/admin/materias",
      "POST",
      { nome },
    );

    if (materia) {
      setMaterias((atuais) => [...atuais, materia].sort((a, b) => a.nome.localeCompare(b.nome)));
      setNomeMateria("");
      setMensagem(`Matéria "${materia.nome}" adicionada.`);
      setRecarregar((atual) => atual + 1);
    }
  }

  async function alterarStatusMateria(materia) {
    if (
      materia.ativa &&
      !window.confirm(
        `Desativar "${materia.nome}"? Ela deixará de aparecer nas seleções, mas as associações atuais serão preservadas.`,
      )
    ) {
      return;
    }

    const atualizada = await enviarMutacao(
      `materia-${materia.id}`,
      `/api/admin/materias/${materia.id}`,
      "PATCH",
      { ativa: !materia.ativa },
    );

    if (atualizada) {
      setMaterias((atuais) =>
        atuais.map((item) => (item.id === atualizada.id ? atualizada : item)),
      );
      setMensagem(
        `Matéria "${atualizada.nome}" ${atualizada.ativa ? "reativada" : "desativada"}.`,
      );
      setRecarregar((atual) => atual + 1);
    }
  }

  async function promoverUsuario(usuario) {
    if (
      !window.confirm(
        `Promover ${usuario.nome} a administrador? Essa conta terá acesso a todas as ferramentas administrativas.`,
      )
    ) {
      return;
    }

    const atualizado = await enviarMutacao(
      `usuario-${usuario.id}`,
      `/api/admin/usuarios/${usuario.id}/administrador`,
      "PATCH",
    );

    if (atualizado) {
      setUsuarios((atuais) =>
        atuais.map((item) => (item.id === atualizado.id ? atualizado : item)),
      );
      setMensagem(`${atualizado.nome} agora é administrador.`);
      setRecarregar((atual) => atual + 1);
    }
  }

  async function alterarSuspensao(usuario) {
    const suspenso = !usuario.suspenso;

    if (
      suspenso &&
      !window.confirm(
        `Suspender ${usuario.nome}? A pessoa perderá acesso, mas a conta e os dados serão preservados.`,
      )
    ) {
      return;
    }

    const atualizado = await enviarMutacao(
      `usuario-${usuario.id}`,
      `/api/admin/usuarios/${usuario.id}/suspensao`,
      "PATCH",
      { suspenso },
    );

    if (atualizado) {
      setUsuarios((atuais) =>
        atuais.map((item) => (item.id === atualizado.id ? atualizado : item)),
      );
      setMensagem(
        `${atualizado.nome} ${atualizado.suspenso ? "foi suspenso" : "teve o acesso restaurado"}.`,
      );
      setRecarregar((atual) => atual + 1);
    }
  }

  async function excluirUsuario(usuario) {
    if (
      !window.confirm(
        `Excluir permanentemente a conta de ${usuario.nome} (${usuario.email})? ` +
          "O perfil, as aulas, as inscrições, as avaliações, os materiais e os arquivos " +
          "associados serão apagados. Esta ação não pode ser desfeita.",
      )
    ) {
      return;
    }

    const removido = await enviarMutacao(
      `usuario-${usuario.id}`,
      `/api/admin/usuarios/${usuario.id}`,
      "DELETE",
    );

    if (removido) {
      setUsuarios((atuais) => atuais.filter((item) => item.id !== removido.id));
      setMensagem(`A conta de ${removido.nome} foi excluída permanentemente.`);
      setRecarregar((atual) => atual + 1);
    }
  }

  function fecharCadastro() {
    if (mutacao === "novo-usuario") {
      return;
    }
    setCadastroAberto(false);
    setErroCadastro("");
    setFormularioUsuario(formularioInicial);
  }

  async function cadastrarUsuario(event) {
    event.preventDefault();
    setErroCadastro("");
    setMensagem("");
    setMutacao("novo-usuario");

    try {
      const resposta = await apiFetch("/api/admin/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formularioUsuario),
      });
      const usuario = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(usuario.error || "Não foi possível cadastrar o usuário.");
      }

      setUsuarios((atuais) =>
        [...atuais, usuario].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      );
      setFormularioUsuario(formularioInicial);
      setCadastroAberto(false);
      setMensagem(
        `Conta de ${usuario.tipoUsuario === "monitor" ? "monitor" : "aluno"} criada com sucesso.`,
      );
      setRecarregar((atual) => atual + 1);
    } catch (error) {
      setErroCadastro(error.message);
    } finally {
      setMutacao("");
    }
  }

  function atualizarCampoUsuario(event) {
    const { name, value } = event.target;
    setFormularioUsuario((atual) => ({ ...atual, [name]: value }));
  }

  const usuariosFiltrados = usuarios.filter((usuario) =>
    `${usuario.nome} ${usuario.email}`
      .toLocaleLowerCase("pt-BR")
      .includes(buscaUsuario.toLocaleLowerCase("pt-BR")),
  );
  const administradoresAtivos = usuarios.filter(
    (usuario) => usuario.administrador && !usuario.suspenso,
  ).length;

  return (
    <div className="admin-page">
      <Header />

      <main className="admin-main">
        <section className="admin-heading">
          <span className="admin-eyebrow">MonitorEasy</span>
          <h1>Administração</h1>
          <p>Gerencie o catálogo, as contas e os indicadores da plataforma.</p>
        </section>

        {carregando && <div className="admin-feedback">Carregando área administrativa...</div>}

        {!carregando && acessoNegado && (
          <div className="admin-feedback admin-error" role="alert">
            Sua conta não tem permissão para acessar esta área.
          </div>
        )}

        {!carregando && !acessoNegado && (
          <>
            <nav className="admin-tabs" aria-label="Seções administrativas">
              {secoes.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={secao === item.id ? "admin-tab active" : "admin-tab"}
                  onClick={() => {
                    setErro("");
                    setMensagem("");
                    setSecao(item.id);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {erro && (
              <div className="admin-feedback admin-error" role="alert">
                {erro}
                <button
                  type="button"
                  className="admin-button"
                  onClick={() => setRecarregar((atual) => atual + 1)}
                >
                  Tentar novamente
                </button>
              </div>
            )}
            {mensagem && (
              <div className="admin-feedback admin-success" role="status">
                {mensagem}
              </div>
            )}

            {secao === "relatorios" && relatorios && (
              <section className="admin-section">
                <div className="admin-section-heading">
                  <div>
                    <h2>Visão geral</h2>
                    <p>Resumo dos dados registrados na plataforma.</p>
                  </div>
                </div>

                <div className="admin-metrics">
                  <article className="admin-metric">
                    <span>Usuários</span>
                    <strong>{relatorios.usuarios}</strong>
                    <small>
                      {relatorios.usuariosAtivos} ativos · {relatorios.administradores} administradores ·{" "}
                      {relatorios.usuariosSuspensos} suspensos
                    </small>
                  </article>
                  <article className="admin-metric">
                    <span>Alunos</span>
                    <strong>{relatorios.alunos}</strong>
                  </article>
                  <article className="admin-metric">
                    <span>Monitores</span>
                    <strong>{relatorios.monitores}</strong>
                  </article>
                  <article className="admin-metric">
                    <span>Matérias ativas</span>
                    <strong>{relatorios.materiasAtivas}</strong>
                    <small>{relatorios.materiasInativas} desativadas</small>
                  </article>
                  <article className="admin-metric">
                    <span>Aulas futuras</span>
                    <strong>{relatorios.aulasAgendadas}</strong>
                    <small>{relatorios.aulasTotal} aulas no total</small>
                  </article>
                  <article className="admin-metric">
                    <span>Avaliações</span>
                    <strong>{relatorios.avaliacoes}</strong>
                    <span className="admin-rating-average">
                      {relatorios.avaliacoes > 0 && (
                        <RatingStars
                          value={relatorios.mediaAvaliacoes}
                          label="Nota média das avaliações"
                        />
                      )}
                      <small>Média {relatorios.mediaAvaliacoes} de 5</small>
                    </span>
                  </article>
                </div>

                <div className="admin-table-card">
                  <h3>Monitores por matéria ativa</h3>
                  {relatorios.monitoresPorMateria.length ? (
                    <ul className="admin-subject-report">
                      {relatorios.monitoresPorMateria.map((item) => (
                        <li key={item.id}>
                          <span>{item.nome}</span>
                          <strong>{item.monitores}</strong>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="admin-empty">Ainda não há matérias ativas.</p>
                  )}
                </div>
              </section>
            )}

            {secao === "materias" && (
              <section className="admin-section">
                <div className="admin-section-heading">
                  <div>
                    <h2>Catálogo de matérias</h2>
                    <p>Matérias ativas ficam disponíveis para os monitores e filtros.</p>
                  </div>
                  <span className="admin-count">
                    {materias.filter((item) => item.ativa).length} ativas
                  </span>
                </div>

                <form className="admin-add-form" onSubmit={adicionarMateria}>
                  <label htmlFor="admin-nova-materia">Adicionar matéria</label>
                  <div>
                    <input
                      id="admin-nova-materia"
                      value={nomeMateria}
                      onChange={(event) => setNomeMateria(event.target.value)}
                      maxLength={100}
                      placeholder="Ex.: Física"
                    />
                    <button type="submit" disabled={mutacao === "nova-materia"}>
                      {mutacao === "nova-materia" ? "Adicionando..." : "Adicionar"}
                    </button>
                  </div>
                </form>

                <div className="admin-table-card">
                  {materias.length ? (
                    <ul className="admin-materia-list">
                      {materias.map((materia) => (
                        <li key={materia.id}>
                          <div>
                            <strong>{materia.nome}</strong>
                            <span className={materia.ativa ? "admin-status active" : "admin-status"}>
                              {materia.ativa ? "Ativa" : "Desativada"}
                            </span>
                          </div>
                          <button
                            type="button"
                            className={materia.ativa ? "admin-button danger" : "admin-button"}
                            disabled={Boolean(mutacao)}
                            onClick={() => alterarStatusMateria(materia)}
                          >
                            {materia.ativa ? "Desativar" : "Reativar"}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="admin-empty">Nenhuma matéria cadastrada.</p>
                  )}
                </div>
              </section>
            )}

            {secao === "usuarios" && (
              <section className="admin-section">
                <div className="admin-section-heading">
                  <div>
                    <h2>Contas da plataforma</h2>
                    <p>
                      Cadastre usuários, promova contas existentes ou suspenda e
                      restaure o acesso.
                    </p>
                  </div>
                  <div className="admin-user-heading-actions">
                    <span className="admin-count">{usuarios.length} contas</span>
                    <button
                      type="button"
                      className="admin-button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        setErroCadastro("");
                        setFormularioUsuario(formularioInicial);
                        setCadastroAberto(true);
                      }}
                    >
                      Cadastrar usuário
                    </button>
                  </div>
                </div>

                <div className="admin-user-search">
                  <label htmlFor="admin-busca-usuario">Buscar usuário</label>
                  <input
                    id="admin-busca-usuario"
                    type="search"
                    value={buscaUsuario}
                    onChange={(event) => setBuscaUsuario(event.target.value)}
                    placeholder="Nome ou e-mail"
                  />
                </div>

                <div className="admin-table-card admin-users-card">
                  {usuariosFiltrados.length ? (
                    <div className="admin-users-list">
                      {usuariosFiltrados.map((usuario) => {
                        const ehProprioUsuario = usuario.id === usuarioAtual?.id;
                        const ultimoAdmin =
                          usuario.administrador &&
                          !usuario.suspenso &&
                          administradoresAtivos <= 1;

                        return (
                          <article className="admin-user-row" key={usuario.id}>
                            <div className="admin-user-profile">
                              <FotoPerfil
                                foto={usuario.fotoPerfil}
                                nome={usuario.nome}
                                className="admin-user-avatar"
                              />
                              <div className="admin-user-info">
                                <strong>{usuario.nome}</strong>
                                <span>{usuario.email}</span>
                                <div>
                                  <span className="admin-role">
                                    {usuario.tipoUsuario === "monitor" ? "Monitor" : "Aluno"}
                                  </span>
                                  {usuario.administrador && (
                                    <span className="admin-role">Administrador</span>
                                  )}
                                  <span
                                    className={
                                      usuario.suspenso
                                        ? "admin-status suspended"
                                        : "admin-status active"
                                    }
                                  >
                                    {usuario.suspenso ? "Suspenso" : "Ativo"}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="admin-user-actions">
                              {!usuario.administrador &&
                                !usuario.suspenso && (
                                  <button
                                    type="button"
                                    className="admin-button"
                                    disabled={Boolean(mutacao)}
                                    onClick={() => promoverUsuario(usuario)}
                                  >
                                    Promover a administrador
                                  </button>
                                )}
                              {usuario.suspenso ? (
                                <button
                                  type="button"
                                  className="admin-button"
                                  disabled={Boolean(mutacao)}
                                  onClick={() => alterarSuspensao(usuario)}
                                >
                                  Restaurar acesso
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="admin-button danger"
                                  disabled={
                                    Boolean(mutacao) ||
                                    ehProprioUsuario ||
                                    ultimoAdmin
                                  }
                                  title={
                                    ehProprioUsuario
                                      ? "Não é possível suspender a própria conta."
                                      : ultimoAdmin
                                        ? "Mantenha ao menos um administrador ativo."
                                        : undefined
                                  }
                                  onClick={() => alterarSuspensao(usuario)}
                                >
                                  Suspender
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-button danger"
                                disabled={
                                  Boolean(mutacao) ||
                                  ehProprioUsuario ||
                                  ultimoAdmin
                                }
                                title={
                                  ehProprioUsuario
                                    ? "Não é possível excluir sua própria conta."
                                    : ultimoAdmin
                                      ? "Mantenha ao menos um administrador ativo."
                                      : "Excluir conta e dados associados permanentemente."
                                }
                                onClick={() => excluirUsuario(usuario)}
                              >
                                Excluir conta
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="admin-empty">Nenhuma conta corresponde à busca.</p>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </main>
      {cadastroAberto && (
        <div
          className="admin-user-dialog-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              fecharCadastro();
            }
          }}
        >
          <section
            ref={dialogRef}
            className="admin-user-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-user-dialog-title"
            aria-describedby="admin-user-dialog-description"
          >
            <header className="admin-user-dialog-heading">
              <div>
                <h2 id="admin-user-dialog-title">Cadastrar usuário</h2>
                <p id="admin-user-dialog-description">
                  Crie uma conta de aluno ou monitor. A senha não será exibida novamente.
                </p>
              </div>
              <button
                type="button"
                className="admin-user-dialog-close"
                aria-label="Fechar formulário"
                disabled={mutacao === "novo-usuario"}
                onClick={fecharCadastro}
              >
                ×
              </button>
            </header>
            <form className="admin-user-dialog-form" onSubmit={cadastrarUsuario}>
              <label htmlFor="admin-novo-nome">Nome de exibição</label>
              <input
                id="admin-novo-nome"
                name="nome"
                type="text"
                value={formularioUsuario.nome}
                onChange={atualizarCampoUsuario}
                autoComplete="name"
                maxLength={100}
                required
              />
              <label htmlFor="admin-novo-email">E-mail</label>
              <input
                id="admin-novo-email"
                name="email"
                type="email"
                value={formularioUsuario.email}
                onChange={atualizarCampoUsuario}
                autoComplete="email"
                maxLength={254}
                required
              />
              <label htmlFor="admin-nova-senha">Senha</label>
              <input
                id="admin-nova-senha"
                name="senha"
                type="password"
                value={formularioUsuario.senha}
                onChange={atualizarCampoUsuario}
                autoComplete="new-password"
                maxLength={72}
                required
              />
              <label htmlFor="admin-novo-tipo">Tipo de conta</label>
              <select
                id="admin-novo-tipo"
                name="tipoUsuario"
                value={formularioUsuario.tipoUsuario}
                onChange={atualizarCampoUsuario}
              >
                <option value="aluno">Aluno</option>
                <option value="monitor">Monitor</option>
              </select>
              {erroCadastro && (
                <p className="admin-feedback admin-error" role="alert">
                  {erroCadastro}
                </p>
              )}
              <div className="admin-user-dialog-actions">
                <button
                  type="button"
                  className="admin-button secondary"
                  disabled={mutacao === "novo-usuario"}
                  onClick={fecharCadastro}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="admin-button"
                  disabled={mutacao === "novo-usuario"}
                >
                  {mutacao === "novo-usuario" ? "Cadastrando..." : "Criar conta"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default Admin;
