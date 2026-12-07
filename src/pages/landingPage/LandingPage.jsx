import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header";
import RatingStars from "../../components/RatingStars";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import "./LandingPage.css";

function LandingPage() {
  const navigate = useNavigate();
  const [monitores, setMonitores] = useState([]);
  const [materias, setMaterias] = useState([]);
  const [materiaSelecionadaId, setMateriaSelecionadaId] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let componenteAtivo = true;
    const filtro = materiaSelecionadaId
      ? `?materiaId=${encodeURIComponent(materiaSelecionadaId)}`
      : "";

    Promise.resolve()
      .then(() => {
        if (!componenteAtivo) {
          return null;
        }

        setCarregando(true);
        setErro("");
        return Promise.all([
          apiFetch(`/api/monitores${filtro}`),
          apiFetch("/api/materias"),
        ]);
      })
      .then(async (respostas) => {
        if (!respostas) {
          return null;
        }

        const [respostaMonitores, respostaMaterias] = respostas;
        const [dadosMonitores, dadosMaterias] = await Promise.all([
          lerRespostaApi(respostaMonitores),
          lerRespostaApi(respostaMaterias),
        ]);

        if (!respostaMonitores.ok) {
          throw new Error(
            dadosMonitores.error || "Nao foi possivel carregar os monitores.",
          );
        }

        if (!respostaMaterias.ok) {
          throw new Error(
            dadosMaterias.error || "Nao foi possivel carregar as materias.",
          );
        }

        return { dadosMonitores, dadosMaterias };
      })
      .then((dados) => {
        if (componenteAtivo && dados) {
          const { dadosMonitores, dadosMaterias } = dados;
          setMonitores(dadosMonitores);
          setMaterias(dadosMaterias);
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
  }, [materiaSelecionadaId, tentativa]);

  return (
    <div className="landing-page">
      <Header />

      <main className="landing-main">
        <section className="landing-hero">
          <span className="landing-tag">Plataforma de ensino</span>

          <h2>Encontre o monitor ideal para aprender melhor</h2>

          <p>
            Conecte-se com monitores qualificados, tire duvidas, agende aulas
            e acompanhe sua evolucao nos estudos.
          </p>
        </section>

        <section className="landing-monitores-section">
          <div className="landing-section-title">
            <h2>Monitores disponiveis</h2>
            <p>Escolha um monitor para saber mais sobre ele.</p>
          </div>

          <div className="landing-matter-filter">
            <p className="landing-matter-filter-label">Filtrar por materia</p>
            <div
              className="landing-matter-filter-list"
              role="group"
              aria-label="Filtrar monitores por materia"
            >
              <button
                className={
                  materiaSelecionadaId === ""
                    ? "landing-matter-filter-button selected"
                    : "landing-matter-filter-button"
                }
                type="button"
                aria-pressed={materiaSelecionadaId === ""}
                onClick={() => setMateriaSelecionadaId("")}
              >
                Todas as materias
              </button>
              {materias.map((materia) => (
                <button
                  className={
                    materiaSelecionadaId === String(materia.id)
                      ? "landing-matter-filter-button selected"
                      : "landing-matter-filter-button"
                  }
                  type="button"
                  key={materia.id}
                  aria-pressed={materiaSelecionadaId === String(materia.id)}
                  onClick={() => setMateriaSelecionadaId(String(materia.id))}
                >
                  {materia.nome}
                </button>
              ))}
            </div>
          </div>

          {carregando && (
            <div className="landing-feedback">Carregando monitores...</div>
          )}

          {!carregando && erro && (
            <div className="landing-feedback landing-feedback-error">
              <p>{erro}</p>
              <button
                className="landing-retry-button"
                type="button"
                onClick={() => setTentativa((atual) => atual + 1)}
              >
                Tentar novamente
              </button>
            </div>
          )}

          {!carregando && !erro && monitores.length === 0 && (
            <div className="landing-feedback">
              Nenhum monitor cadastrado no banco de dados.
            </div>
          )}

          {!carregando && !erro && monitores.length > 0 && (
            <div className="landing-cards-container">
              {monitores.map((monitor) => (
                <div className="landing-card" key={monitor.id}>
                  <div className="landing-avatar">{monitor.nome.charAt(0)}</div>

                  <h3>{monitor.nome}</h3>

                  <span className="landing-materia">{monitor.materia}</span>

                  <p>{monitor.descricao}</p>

                  <div className="landing-card-info">
                    <span className="landing-card-rating">
                      {monitor.avaliacao !== "Sem nota" && (
                        <RatingStars
                          value={Number(monitor.avaliacao)}
                          label={`Nota de ${monitor.nome}`}
                        />
                      )}
                      <span>
                        {monitor.avaliacao === "Sem nota"
                          ? "Sem nota"
                          : `${monitor.avaliacao} / 5`}
                      </span>
                    </span>
                  </div>

                  <button
                    className="landing-profile-button"
                    type="button"
                    onClick={() => navigate(`/perfil-monitor/${monitor.id}`)}
                  >
                    Ver perfil
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default LandingPage;
