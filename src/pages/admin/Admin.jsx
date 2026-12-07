import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header";
import RatingStars from "../../components/RatingStars";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import "./Admin.css";

const secoes = [
  { id: "relatorios", label: "Relatorios" },
  { id: "materias", label: "Materias" },
  { id: "usuarios", label: "Usuarios" },
];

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

  useEffect(() => {
    let componenteAtivo = true;

    async function carregarDados() {
      try {
        const respostaSessao = await apiFetch("/api/session");
        const sessao = await lerRespostaApi(respostaSessao);

        if (!respostaSessao.ok) {
          navigate("/login", {
            state: { mensagem: "Entre na sua conta para acessar a administracao." },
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
            resultados[falha].error || "Nao foi possivel carregar os dados administrativos.",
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
        throw new Error(resultado.error || "Nao foi possivel concluir a operacao.");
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
      setErro("Informe o nome da materia.");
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
      setMensagem(`Materia "${materia.nome}" adicionada.`);
      setRecarregar((atual) => atual + 1);
    }
  }

  async function alterarStatusMateria(materia) {
    if (
      materia.ativa &&
      !window.confirm(
        `Desativar "${materia.nome}"? Ela deixara de aparecer nas selecoes, mas as associacoes atuais serao preservadas.`,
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
        `Materia "${atualizada.nome}" ${atualizada.ativa ? "reativada" : "desativada"}.`,
      );
      setRecarregar((atual) => atual + 1);
    }
  }

  async function promoverUsuario(usuario) {
    if (
      !window.confirm(
        `Promover ${usuario.nome} a administrador? Essa conta tera acesso a todas as ferramentas administrativas.`,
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
      setMensagem(`${atualizado.nome} agora e administrador.`);
      setRecarregar((atual) => atual + 1);
    }
  }

  async function alterarSuspensao(usuario) {
    const suspenso = !usuario.suspenso;

    if (
      suspenso &&
      !window.confirm(
        `Suspender ${usuario.nome}? A pessoa perdera acesso, mas a conta e os dados serao preservados.`,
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
          <h1>Administracao</h1>
          <p>Gerencie o catalogo, as contas e os indicadores da plataforma.</p>
        </section>

        {carregando && <div className="admin-feedback">Carregando area administrativa...</div>}

        {!carregando && acessoNegado && (
          <div className="admin-feedback admin-error" role="alert">
            Sua conta nao tem permissao para acessar esta area.
          </div>
        )}

        {!carregando && !acessoNegado && (
          <>
            <nav className="admin-tabs" aria-label="Secoes administrativas">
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
                    <h2>Visao geral</h2>
                    <p>Resumo dos dados registrados na plataforma.</p>
                  </div>
                </div>

                <div className="admin-metrics">
                  <article className="admin-metric">
                    <span>Usuarios</span>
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
                    <span>Materias ativas</span>
                    <strong>{relatorios.materiasAtivas}</strong>
                    <small>{relatorios.materiasInativas} desativadas</small>
                  </article>
                  <article className="admin-metric">
                    <span>Aulas futuras</span>
                    <strong>{relatorios.aulasAgendadas}</strong>
                    <small>{relatorios.aulasTotal} aulas no total</small>
                  </article>
                  <article className="admin-metric">
                    <span>Avaliacoes</span>
                    <strong>{relatorios.avaliacoes}</strong>
                    <span className="admin-rating-average">
                      {relatorios.avaliacoes > 0 && (
                        <RatingStars
                          value={relatorios.mediaAvaliacoes}
                          label="Nota media das avaliacoes"
                        />
                      )}
                      <small>Media {relatorios.mediaAvaliacoes} de 5</small>
                    </span>
                  </article>
                </div>

                <div className="admin-table-card">
                  <h3>Monitores por materia ativa</h3>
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
                    <p className="admin-empty">Ainda nao ha materias ativas.</p>
                  )}
                </div>
              </section>
            )}

            {secao === "materias" && (
              <section className="admin-section">
                <div className="admin-section-heading">
                  <div>
                    <h2>Catalogo de materias</h2>
                    <p>Materias ativas ficam disponiveis para os monitores e filtros.</p>
                  </div>
                  <span className="admin-count">{materias.filter((item) => item.ativa).length} ativas</span>
                </div>

                <form className="admin-add-form" onSubmit={adicionarMateria}>
                  <label htmlFor="admin-nova-materia">Adicionar materia</label>
                  <div>
                    <input
                      id="admin-nova-materia"
                      value={nomeMateria}
                      onChange={(event) => setNomeMateria(event.target.value)}
                      maxLength={100}
                      placeholder="Ex.: Fisica"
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
                    <p className="admin-empty">Nenhuma materia cadastrada.</p>
                  )}
                </div>
              </section>
            )}

            {secao === "usuarios" && (
              <section className="admin-section">
                <div className="admin-section-heading">
                  <div>
                    <h2>Contas da plataforma</h2>
                    <p>Promova contas existentes ou suspenda e restaure o acesso.</p>
                  </div>
                  <span className="admin-count">{usuarios.length} contas</span>
                </div>

                <div className="admin-user-search">
                  <label htmlFor="admin-busca-usuario">Buscar usuario</label>
                  <input
                    id="admin-busca-usuario"
                    type="search"
                    value={buscaUsuario}
                    onChange={(event) => setBuscaUsuario(event.target.value)}
                    placeholder="Nome ou email"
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
                            <div className="admin-user-info">
                              <strong>{usuario.nome}</strong>
                              <span>{usuario.email}</span>
                              <div>
                                <span className="admin-role">{usuario.tipoUsuario}</span>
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
                            <div className="admin-user-actions">
                              {!usuario.administrador &&
                                !usuario.suspenso && (
                                  <button
                                    type="button"
                                    className="admin-button"
                                    disabled={Boolean(mutacao)}
                                    onClick={() => promoverUsuario(usuario)}
                                  >
                                    Promover admin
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
                                      ? "Nao e possivel suspender a propria conta."
                                      : ultimoAdmin
                                        ? "Mantenha ao menos um administrador ativo."
                                        : undefined
                                  }
                                  onClick={() => alterarSuspensao(usuario)}
                                >
                                  Suspender
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="admin-empty">Nenhuma conta corresponde a busca.</p>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default Admin;
