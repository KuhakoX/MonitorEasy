import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Room, RoomEvent, Track } from "livekit-client";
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

  return <audio className="videoaula-audio-track" ref={elementRef} autoPlay />;
}

function IconeControle({ tipo, ativo }) {
  if (tipo === "microfone") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {ativo ? (
          <>
            <rect x="9" y="3" width="6" height="12" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
          </>
        ) : (
          <>
            <path d="m3 3 18 18M9 9v3a3 3 0 0 0 5.12 2.12M15 9V6a3 3 0 0 0-5.8-1M5 11a7 7 0 0 0 11.46 5.4M19 11a7 7 0 0 1-1 3.6M12 18v3m-4 0h8" />
          </>
        )}
      </svg>
    );
  }

  if (tipo === "camera") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {ativo ? (
          <>
            <rect x="3" y="6" width="13" height="12" rx="2" />
            <path d="m16 10 5-3v10l-5-3z" />
          </>
        ) : (
          <>
            <path d="m3 3 18 18M10 6h4a2 2 0 0 1 2 2v1l5-3v10l-3.1-1.86M16 16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8c0-.36.1-.7.26-.98" />
          </>
        )}
      </svg>
    );
  }

  if (tipo === "tela") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <path d="M8 21h8m-4-4v4m-2-9 2-2 2 2m-2-2v5" />
      </svg>
    );
  }

  if (tipo === "chat") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6a7.5 7.5 0 1 1 17-3.5Z" />
        <path d="M7.5 11.5h9m-9 3h6" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12h-2" />
    </svg>
  );
}

function BotaoControle({
  id,
  label,
  tipo,
  ativo,
  pressed,
  className = "",
  disabled = false,
  onClick,
  ...props
}) {
  return (
    <button
      type="button"
      className={`videoaula-control ${className}`}
      aria-label={label}
      aria-describedby={`${id}-tooltip`}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      <IconeControle tipo={tipo} ativo={ativo} />
      <span className="videoaula-control-tooltip" id={`${id}-tooltip`} aria-hidden="true">
        {label}
      </span>
    </button>
  );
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
  const [chatAberto, setChatAberto] = useState(false);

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
      <main className="videoaula-main">
        <header className="videoaula-heading">
          <div className="videoaula-title-group">
            <p className="videoaula-eyebrow">MONITOREASY · SALA AO VIVO</p>
            <h1 title={aula?.titulo || "Videoaula"}>
              {aula?.titulo || "Videoaula"}
            </h1>
            <div className="videoaula-session-meta">
              <span
                className={`videoaula-connection-dot videoaula-connection-${estado}`}
                aria-hidden="true"
              />
              <span>
                {estado === "connected"
                  ? "Conectado"
                  : estado === "connecting"
                    ? "Conectando..."
                    : estado === "error"
                      ? "Falha na conexão"
                      : "Desconectado"}
              </span>
              {aula?.monitorNome && (
                <>
                  <span className="videoaula-meta-separator" aria-hidden="true">
                    ·
                  </span>
                  <span>Com {aula.monitorNome}</span>
                </>
              )}
              {estado === "connected" && (
                <>
                  <span className="videoaula-meta-separator" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    {participantes.length}{" "}
                    {participantes.length === 1 ? "participante" : "participantes"}
                  </span>
                </>
              )}
            </div>
          </div>
          <span className="videoaula-private-badge">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" />
            </svg>
            Sala privada
          </span>
        </header>

        {erro && (
          <p className="videoaula-error" role="alert">
            {erro}
          </p>
        )}

        <div
          className={`videoaula-layout${chatAberto ? " videoaula-layout-chat-open" : ""}`}
        >
          <section className="videoaula-stage" aria-label="Transmissao da videoaula">
            {estado === "connecting" && (
              <div className="videoaula-placeholder">
                <span className="videoaula-loading-indicator" aria-hidden="true" />
                <p>Conectando à sala...</p>
              </div>
            )}
            {estado === "error" && (
              <p className="videoaula-placeholder">
                Não foi possível entrar na sala. Confira a mensagem acima.
              </p>
            )}
            {estado === "connected" && tracks.length === 0 && (
              <div className="videoaula-placeholder">
                <span className="videoaula-empty-camera" aria-hidden="true">
                  <IconeControle tipo="camera" ativo={false} />
                </span>
                <p>Aguardando vídeo dos participantes...</p>
              </div>
            )}
            {tracks.map((item) => (
              <VideoTrack key={item.sid} item={item} />
            ))}
            {audioTracks.map((item) => (
              <AudioTrack key={item.id} track={item.track} />
            ))}
          </section>

          {chatAberto && (
            <aside className="videoaula-chat" id="videoaula-chat">
              <div className="videoaula-chat-header">
                <div>
                  <h2>Chat da sala</h2>
                  <p>{participantes.length} na chamada</p>
                </div>
                <BotaoControle
                  id="fechar-chat"
                  label="Fechar chat"
                  tipo="chat"
                  className="videoaula-chat-close"
                  onClick={() => setChatAberto(false)}
                />
              </div>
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
          )}
        </div>

        <footer className="videoaula-control-dock">
          <div className="videoaula-controls" aria-label="Controles da videoaula">
            <BotaoControle
              id="microfone"
              label={microfoneAtivo ? "Desativar microfone" : "Ativar microfone"}
              tipo="microfone"
              ativo={microfoneAtivo}
              pressed={microfoneAtivo}
              className={!microfoneAtivo ? "videoaula-control-muted" : ""}
              onClick={alternarMicrofone}
              disabled={estado !== "connected"}
            />
            <BotaoControle
              id="camera"
              label={cameraAtiva ? "Desativar câmera" : "Ativar câmera"}
              tipo="camera"
              ativo={cameraAtiva}
              pressed={cameraAtiva}
              className={!cameraAtiva ? "videoaula-control-muted" : ""}
              onClick={alternarCamera}
              disabled={estado !== "connected"}
            />
            <BotaoControle
              id="compartilhar-tela"
              label={
                telaCompartilhada
                  ? "Parar compartilhamento de tela"
                  : "Compartilhar tela"
              }
              tipo="tela"
              ativo={telaCompartilhada}
              pressed={telaCompartilhada}
              className={telaCompartilhada ? "videoaula-control-active" : ""}
              onClick={alternarCompartilhamentoTela}
              disabled={estado !== "connected"}
            />
            <span className="videoaula-control-divider" aria-hidden="true" />
            <BotaoControle
              id="abrir-chat"
              label={chatAberto ? "Fechar chat" : "Abrir chat"}
              tipo="chat"
              pressed={chatAberto}
              aria-expanded={chatAberto}
              aria-controls="videoaula-chat"
              className={chatAberto ? "videoaula-control-active" : ""}
              onClick={() => setChatAberto((aberto) => !aberto)}
            />
            <span className="videoaula-control-divider" aria-hidden="true" />
            <BotaoControle
              id="sair-da-aula"
              label="Sair da aula"
              tipo="sair"
              className="videoaula-control-danger"
              onClick={sairDaAula}
            />
          </div>
        </footer>
      </main>
    </div>
  );
}

export default Videoaula;
