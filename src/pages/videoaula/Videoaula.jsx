import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Room, RoomEvent, Track } from "livekit-client";
import Header from "../../components/Header";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import "./Videoaula.css";

function VideoTrack({ item }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;

    if (!element) {
      return undefined;
    }

    item.track.attach(element);
    return () => {
      item.track.detach(element);
    };
  }, [item.track]);

  return (
    <article
      className={`videoaula-tile${item.compartilhandoTela ? " videoaula-tile-screen" : ""}`}
    >
      <video
        ref={elementRef}
        autoPlay
        playsInline
        muted={item.local}
        aria-label={`Video de ${item.nome}`}
      />
      <span>{item.compartilhandoTela ? `${item.nome} - tela` : item.nome}</span>
    </article>
  );
}

function AudioTrack({ track }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;

    if (!element) {
      return undefined;
    }

    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);

  return <audio ref={elementRef} autoPlay />;
}

function Videoaula() {
  const { id } = useParams();
  const navigate = useNavigate();
  const roomRef = useRef(null);
  const [estado, setEstado] = useState("connecting");
  const [erro, setErro] = useState("");
  const [aula, setAula] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [audioTracks, setAudioTracks] = useState([]);
  const [participantes, setParticipantes] = useState([]);
  const [mensagens, setMensagens] = useState([]);
  const [mensagem, setMensagem] = useState("");
  const [microfoneAtivo, setMicrofoneAtivo] = useState(true);
  const [cameraAtiva, setCameraAtiva] = useState(true);
  const [telaCompartilhada, setTelaCompartilhada] = useState(false);

  useEffect(() => {
    let ativa = true;
    let room;

    async function conectar() {
      try {
        const respostaToken = await apiFetch(`/api/aulas/${id}/video-token`, {
          method: "POST",
        });
        const dadosToken = await lerRespostaApi(respostaToken);

        if (!respostaToken.ok) {
          throw new Error(dadosToken.error || "Nao foi possivel acessar a videoaula.");
        }

        if (!ativa) {
          return;
        }

        setAula(dadosToken.aula);
        room = new Room();
        roomRef.current = room;

        const atualizarTracks = () => {
          const participantes = [
            { participante: room.localParticipant, local: true },
            ...[...room.remoteParticipants.values()].map((participante) => ({
              participante,
              local: false,
            })),
          ];
          setParticipantes(
            participantes.map(({ participante, local }) => ({
              id: participante.identity,
              nome: local ? "Voce" : participante.name || participante.identity,
            })),
          );
          setTelaCompartilhada(
            [...room.localParticipant.trackPublications.values()].some(
              (publicacao) => publicacao.source === Track.Source.ScreenShare,
            ),
          );

          setTracks(
            participantes.flatMap(({ participante, local }) =>
              [...participante.trackPublications.values()]
                .filter(
                  (publicacao) =>
                    publicacao.track?.kind === Track.Kind.Video,
                )
                .map((publicacao) => ({
                  track: publicacao.track,
                  sid: publicacao.trackSid,
                  nome: local ? "Voce" : participante.name || participante.identity,
                  local,
                  compartilhandoTela:
                    publicacao.source === Track.Source.ScreenShare,
                })),
            ),
          );
          setAudioTracks(
            [...room.remoteParticipants.values()].flatMap((participante) =>
                [...participante.trackPublications.values()]
                  .filter(
                    (publicacao) =>
                      publicacao.track?.kind === Track.Kind.Audio,
                  )
                  .map((publicacao) => ({
                    id: publicacao.trackSid,
                    track: publicacao.track,
                  })),
            ),
          );
        };

        room.on(RoomEvent.TrackSubscribed, atualizarTracks);
        room.on(RoomEvent.TrackUnsubscribed, atualizarTracks);
        room.on(RoomEvent.LocalTrackPublished, atualizarTracks);
        room.on(RoomEvent.LocalTrackUnpublished, atualizarTracks);
        room.on(RoomEvent.ParticipantConnected, atualizarTracks);
        room.on(RoomEvent.ParticipantDisconnected, atualizarTracks);
        room.on(RoomEvent.DataReceived, (payload, participante) => {
          try {
            const recebido = JSON.parse(new TextDecoder().decode(payload));

            if (typeof recebido.texto === "string") {
              setMensagens((atuais) => [
                ...atuais,
                {
                  id: `${Date.now()}-${Math.random()}`,
                  nome: participante?.name || participante?.identity || "Participante",
                  texto: recebido.texto,
                },
              ]);
            }
          } catch {
            setErro("Uma mensagem do chat nao pode ser exibida.");
          }
        });
        room.on(RoomEvent.Disconnected, () => {
          if (ativa) {
            setEstado("disconnected");
          }
        });

        await room.connect(dadosToken.url, dadosToken.token);

        if (!ativa) {
          await room.disconnect();
          return;
        }

        setEstado("connected");
        atualizarTracks();

        try {
          await room.localParticipant.setCameraEnabled(true);
          setCameraAtiva(true);
        } catch {
          setCameraAtiva(false);
          setErro("Camera indisponivel. Verifique a permissao do navegador.");
        }

        try {
          await room.localParticipant.setMicrophoneEnabled(true);
          setMicrofoneAtivo(true);
        } catch {
          setMicrofoneAtivo(false);
          setErro("Microfone indisponivel. Verifique a permissao do navegador.");
        }
      } catch (error) {
        if (ativa) {
          setEstado("error");
          setErro(error.message);
        }
      }
    }

    void conectar();

    return () => {
      ativa = false;
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, [id]);

  async function alternarMicrofone() {
    const room = roomRef.current;

    if (!room) {
      return;
    }

    try {
      await room.localParticipant.setMicrophoneEnabled(!microfoneAtivo);
      setMicrofoneAtivo(!microfoneAtivo);
    } catch (error) {
      setErro(error.message || "Nao foi possivel alterar o microfone.");
    }
  }

  async function alternarCamera() {
    const room = roomRef.current;

    if (!room) {
      return;
    }

    try {
      await room.localParticipant.setCameraEnabled(!cameraAtiva);
      setCameraAtiva(!cameraAtiva);
    } catch (error) {
      setErro(error.message || "Nao foi possivel alterar a camera.");
    }
  }

  async function alternarCompartilhamentoTela() {
    const room = roomRef.current;

    if (!room) {
      return;
    }

    try {
      await room.localParticipant.setScreenShareEnabled(!telaCompartilhada);
      setTelaCompartilhada(!telaCompartilhada);
    } catch (error) {
      setErro(error.message || "Nao foi possivel compartilhar a tela.");
    }
  }

  async function enviarMensagem(event) {
    event.preventDefault();
    const texto = mensagem.trim();
    const room = roomRef.current;

    if (!texto || !room) {
      return;
    }

    try {
      await room.localParticipant.publishData(
        new TextEncoder().encode(JSON.stringify({ texto })),
        { reliable: true },
      );
      setMensagens((atuais) => [
        ...atuais,
        {
          id: `${Date.now()}-${Math.random()}`,
          nome: "Voce",
          texto,
        },
      ]);
      setMensagem("");
    } catch (error) {
      setErro(error.message || "Nao foi possivel enviar a mensagem.");
    }
  }

  async function sairDaAula() {
    await roomRef.current?.disconnect();
    navigate(
      aula?.monitorId ? `/perfil-monitor/${aula.monitorId}` : "/",
      { replace: true },
    );
  }

  return (
    <div className="videoaula-page">
      <Header />
      <main className="videoaula-main">
        <div className="videoaula-heading">
          <div>
            <h1>{aula?.titulo || "Videoaula"}</h1>
            <p>
              {estado === "connected"
                ? "Conectado"
                : estado === "connecting"
                  ? "Conectando..."
                  : "Desconectado"}
              {aula?.monitorNome ? ` · Monitor: ${aula.monitorNome}` : ""}
            </p>
          </div>
          <button type="button" onClick={sairDaAula}>
            Sair da aula
          </button>
        </div>

        {erro && (
          <p className="videoaula-error" role="alert">
            {erro}
          </p>
        )}

        <div className="videoaula-layout">
          <section className="videoaula-stage" aria-label="Participantes da aula">
            {estado === "connecting" && (
              <p className="videoaula-placeholder">Conectando a sala...</p>
            )}
            {estado === "error" && (
              <p className="videoaula-placeholder">Nao foi possivel entrar na sala.</p>
            )}
            {estado === "connected" && tracks.length === 0 && (
              <p className="videoaula-placeholder">
                Sua camera esta desligada. Ative-a nos controles para aparecer.
              </p>
            )}
            {tracks.map((item) => (
              <VideoTrack key={item.sid} item={item} />
            ))}
            {audioTracks.map((item) => (
              <AudioTrack key={item.id} track={item.track} />
            ))}
          </section>

          <aside className="videoaula-chat">
            <h2>Chat da aula</h2>
            <div className="videoaula-participants">
              <strong>Participantes ({participantes.length})</strong>
              <ul>
                {participantes.map((participante) => (
                  <li key={participante.id}>{participante.nome}</li>
                ))}
              </ul>
            </div>
            <div className="videoaula-messages" aria-live="polite">
              {mensagens.map((item) => (
                <p className="videoaula-message" key={item.id}>
                  <strong>{item.nome}</strong>
                  <span>{item.texto}</span>
                </p>
              ))}
              {mensagens.length === 0 && (
                <p className="videoaula-empty-chat">As mensagens nao ficam salvas.</p>
              )}
            </div>
            <form onSubmit={enviarMensagem}>
              <input
                type="text"
                aria-label="Mensagem do chat"
                placeholder="Escreva uma mensagem"
                value={mensagem}
                onChange={(event) => setMensagem(event.target.value)}
                maxLength={1000}
                disabled={estado !== "connected"}
              />
              <button type="submit" disabled={!mensagem.trim() || estado !== "connected"}>
                Enviar
              </button>
            </form>
          </aside>
        </div>

        <div className="videoaula-controls" aria-label="Controles da videoaula">
          <button
            type="button"
            onClick={alternarMicrofone}
            disabled={estado !== "connected"}
          >
            {microfoneAtivo ? "Desativar microfone" : "Ativar microfone"}
          </button>
          <button
            type="button"
            onClick={alternarCamera}
            disabled={estado !== "connected"}
          >
            {cameraAtiva ? "Desativar camera" : "Ativar camera"}
          </button>
          <button
            type="button"
            onClick={alternarCompartilhamentoTela}
            disabled={estado !== "connected"}
          >
            {telaCompartilhada ? "Parar compartilhamento" : "Compartilhar tela"}
          </button>
        </div>
      </main>
    </div>
  );
}

export default Videoaula;
