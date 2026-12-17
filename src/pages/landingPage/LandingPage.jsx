import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header";
import FotoPerfil from "../../components/FotoPerfil";
import RatingStars from "../../components/RatingStars";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import { ordenarMonitoresPorAvaliacao } from "./ordenarMonitores.js";
import "./LandingPage.css";

function LandingPage() {
  const navigate = useNavigate();
  const [monitores, setMonitores] = useState([]);
  const [materias, setMaterias] = useState([]);
  const [materiaSelecionadaId, setMateriaSelecionadaId] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [avisoFotos, setAvisoFotos] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const monitoresOrdenados = useMemo(
    () => ordenarMonitoresPorAvaliacao(monitores),
    [monitores],
  );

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
        setAvisoFotos(false);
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
            dadosMonitores.error || "Não foi possível carregar os monitores.",
          );
        }

        if (!respostaMaterias.ok) {
          throw new Error(
            dadosMaterias.error || "Não foi possível carregar as matérias.",
          );
        }

        return { dadosMonitores, dadosMaterias };
      })
      .then((dados) => {
        if (componenteAtivo && dados) {
          const { dadosMonitores, dadosMaterias } = dados;
          setMonitores(dadosMonitores);
          setMaterias(dadosMaterias);
          setAvisoFotos(
            dadosMonitores.some((monitor) => monitor.fotoPerfilIndisponivel),
          );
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
            Conecte-se com monitores qualificados, tire dúvidas, agende aulas
            e acompanhe sua evolução nos estudos.
          </p>
        </section>

        <section className="landing-monitores-section">
          <div className="landing-section-title">
            <h2>Monitores disponíveis</h2>
            <p>Escolha um monitor para saber mais sobre ele.</p>
          </div>

          <div className="landing-matter-filter">
            <p className="landing-matter-filter-label">Filtrar por matéria</p>
            <div
              className="landing-matter-filter-list"
              role="group"
              aria-label="Filtrar monitores por matéria"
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
                Todas as matérias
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
              Nenhum monitor cadastrado ainda.
            </div>
          )}

          {!carregando && !erro && avisoFotos && (
            <div className="landing-feedback landing-feedback-warning" role="status">
              Alguns dados de foto não puderam ser carregados. Os monitores estão
              disponíveis e as iniciais serão exibidas no lugar das fotos.
            </div>
          )}

          {!carregando && !erro && monitores.length > 0 && (
            <div className="landing-cards-container">
              {monitoresOrdenados.map((monitor) => (
                <div className="landing-card" key={monitor.id}>
                  <FotoPerfil
                    foto={monitor.fotoPerfil}
                    nome={monitor.nome}
                    className="landing-avatar"
                  />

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
