import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Room, RoomEvent, Track } from "livekit-client";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import FotoPerfil from "../../components/FotoPerfil";
import QuadroColaborativo from "./VideoaulaBoard";
import {
  applyBoardOperation,
  createEmptyBoardState,
  IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  mergeBoardSnapshot,
  validarArquivoImagem,
} from "./boardState.js";
import { isVisibleTrackPublication } from "./videoaulaTracks.js";
import "./Videoaula.css";

const TAMANHO_PARTE_QUADRO = 6000;
const TOPICO_IMAGEM_QUADRO = "monitoreasy-board-image";

function gerarId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}

function converterBase64(bytes) {
  let binario = "";
  for (const byte of bytes) {
    binario += String.fromCharCode(byte);
  }
  return btoa(binario);
}

function decodificarBase64(valor) {
  const binario = atob(valor);
  return Uint8Array.from(binario, (caractere) => caractere.charCodeAt(0));
}

function progressoNormalizado(valor) {
  if (!Number.isFinite(valor)) {
    return 0;
  }
  const fracao = valor > 1 ? valor / 100 : valor;
  return Math.min(1, Math.max(0, fracao));
}

function idImagemValido(valor) {
  return (
    typeof valor === "string" &&
    valor.length > 0 &&
    valor.length <= 160 &&
    /^[a-zA-Z0-9._-]+$/.test(valor)
  );
}

function obterFotoPerfil(metadata) {
  if (!metadata) {
    return null;
  }

  try {
    const dados = JSON.parse(metadata);
    return typeof dados.fotoPerfil === "string" ? dados.fotoPerfil : null;
  } catch {
    return null;
  }
}

async function enviarArquivoImagem(
  room,
  id,
  blob,
  destinatarios,
  aoProgredir,
) {
  const arquivo = new File([blob], id, { type: blob.type });
  const opcoes = {
    topic: TOPICO_IMAGEM_QUADRO,
    mimeType: blob.type,
    compress: false,
    onProgress: (progress) =>
      aoProgredir(progressoNormalizado(progress)),
  };
  if (destinatarios) {
    opcoes.destinationIdentities = destinatarios;
  }
  await room.localParticipant.sendFile(arquivo, opcoes);
}

function VideoTrack({ item, focused, onFocusToggle }) {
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
      className={`videoaula-tile${item.compartilhandoTela ? " videoaula-tile-screen" : ""}${focused ? " videoaula-tile-focused" : ""}`}
    >
      <video
        ref={elementRef}
        autoPlay
        playsInline
        muted={item.local}
        aria-label={`Vídeo de ${item.nome}`}
      />
      <span className="videoaula-tile-name">
        <FotoPerfil
          foto={item.fotoPerfil}
          nome={item.nome}
          className="videoaula-tile-avatar"
        />
        {item.compartilhandoTela ? `${item.nome} - tela` : item.nome}
      </span>
      <BotaoControle
        id={`foco-${item.sid}`}
        label={focused ? "Voltar à grade de vídeos" : "Focar esta transmissão"}
        tipo="foco"
        pressed={focused}
        className="videoaula-tile-focus-control"
        onClick={() => onFocusToggle(item.sid)}
      />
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

  if (tipo === "quadro") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3" y="4" width="18" height="14" rx="2" />
        <path d="M8 21h8m-4-3v3m-5-8 3-3 2 2 3-4" />
      </svg>
    );
  }

  if (tipo === "foco") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" />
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

function VideoaulaSala({ id }) {
  const navigate = useNavigate();
  const roomRef = useRef(null);
  const boardStateRef = useRef(createEmptyBoardState());
  const boardSyncRequestsRef = useRef(new Map());
  const boardSnapshotChunksRef = useRef(new Map());
  const imageAssetsRef = useRef(new Map());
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
  const [quadroAberto, setQuadroAberto] = useState(false);
  const [focoTrackSid, setFocoTrackSid] = useState(null);
  const [estadoQuadro, setEstadoQuadro] = useState(createEmptyBoardState);
  const [imageUrls, setImageUrls] = useState({});
  const [transferenciasImagem, setTransferenciasImagem] = useState({});

  function atualizarEstadoQuadro(atualizador) {
    const proximo = atualizador(boardStateRef.current);
    boardStateRef.current = proximo;
    setEstadoQuadro(proximo);
  }

  function publicarOperacaoQuadro(operacao) {
    atualizarEstadoQuadro((atual) => applyBoardOperation(atual, operacao));
    const room = roomRef.current;
    if (!room) {
      return;
    }

    void room.localParticipant
      .publishData(
        new TextEncoder().encode(
          JSON.stringify({ type: "board:operation", operation: operacao }),
        ),
        { reliable: true },
      )
      .catch((error) =>
        setErro(error.message || "Não foi possível compartilhar a alteração do quadro."),
      );
  }

  function atualizarTransferenciaImagem(id, atualizacao) {
    setTransferenciasImagem((atuais) => ({
      ...atuais,
      [id]: { ...atuais[id], ...atualizacao },
    }));
  }

  function registrarAssetImagem(id, blob) {
    const anterior = imageAssetsRef.current.get(id);
    if (anterior) {
      URL.revokeObjectURL(anterior.url);
    }

    const url = URL.createObjectURL(blob);
    imageAssetsRef.current.set(id, { blob, url });
    setImageUrls((atuais) => ({ ...atuais, [id]: url }));
  }

  async function adicionarImagemQuadro(file, position) {
    const erroArquivo = validarArquivoImagem(file);
    if (erroArquivo) {
      setErro(erroArquivo);
      return;
    }

    const imagem = {
      id: gerarId(),
      ...position,
      mimeType: file.type,
      size: file.size,
      updatedAt: Date.now(),
    };
    const operacao = { type: "image:upsert", image: imagem };
    registrarAssetImagem(imagem.id, file);
    atualizarEstadoQuadro((atual) => applyBoardOperation(atual, operacao));
    atualizarTransferenciaImagem(imagem.id, {
      status: "enviando",
      progress: 0,
    });

    const room = roomRef.current;
    if (!room) {
      atualizarTransferenciaImagem(imagem.id, {
        status: "concluida",
        progress: 1,
      });
      return;
    }

    try {
      await room.localParticipant.publishData(
        new TextEncoder().encode(JSON.stringify({
          type: "board:operation",
          operation: operacao,
        })),
        { reliable: true },
      );
      await enviarArquivoImagem(
        room,
        imagem.id,
        file,
        undefined,
        (progress) =>
          atualizarTransferenciaImagem(imagem.id, {
            status: "enviando",
            progress,
          }),
      );
      atualizarTransferenciaImagem(imagem.id, {
        status: "concluida",
        progress: 1,
      });
    } catch (error) {
      atualizarTransferenciaImagem(imagem.id, {
        status: "erro",
        error: "Falha ao enviar",
      });
      setErro(
        error.message || "Não foi possível compartilhar a imagem na sala.",
      );
    }
  }

  useEffect(() => {
    let ativa = true;
    let room;
    let boardSyncTimer;
    const imageAssets = imageAssetsRef.current;
    boardSyncRequestsRef.current.clear();
    boardSnapshotChunksRef.current.clear();

    async function conectar() {
      try {
        const respostaToken = await apiFetch(`/api/aulas/${id}/video-token`, {
          method: "POST",
        });
        const dadosToken = await lerRespostaApi(respostaToken);

        if (!respostaToken.ok) {
          throw new Error(dadosToken.error || "Não foi possível acessar a videoaula.");
        }

        if (!ativa) {
          return;
        }

        setAula(dadosToken.aula);
        room = new Room({
          dataStream: {
            maxPayloadByteLength: MAX_IMAGE_BYTES,
            maxOpenStreamsPerParticipant: 4,
          },
        });
        roomRef.current = room;
        room.registerByteStreamHandler(TOPICO_IMAGEM_QUADRO, (reader) => {
          const imageId = reader.info.name;
          const mimeType = reader.info.mimeType;
          if (!idImagemValido(imageId) || !IMAGE_MIME_TYPES.has(mimeType)) {
            setErro("A sala enviou um arquivo de imagem inválido.");
            void reader.readAll().catch((error) =>
              setErro(
                error.message || "Não foi possível descartar a transferência inválida.",
              ),
            );
            return;
          }

          atualizarTransferenciaImagem(imageId, {
            status: "recebendo",
            progress: 0,
          });
          reader.onProgress = (progress) =>
            atualizarTransferenciaImagem(imageId, {
              status: "recebendo",
              progress: progressoNormalizado(progress),
            });
          void reader
            .readAll()
            .then((partes) => {
              const blob = new Blob(partes, { type: mimeType });
              if (blob.size > MAX_IMAGE_BYTES || blob.size === 0) {
                throw new Error("A imagem recebida excede o limite de 10 MB.");
              }
              registrarAssetImagem(imageId, blob);
              atualizarTransferenciaImagem(imageId, {
                status: "concluida",
                progress: 1,
              });
            })
            .catch((error) => {
              atualizarTransferenciaImagem(imageId, {
                status: "erro",
                error: "Falha ao receber",
              });
              setErro(
                error.message || "Não foi possível receber a imagem do quadro.",
              );
            });
        });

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
              nome: local ? "Você" : participante.name || participante.identity,
              fotoPerfil: local
                ? dadosToken.fotoPerfil || null
                : obterFotoPerfil(participante.metadata),
            })),
          );
          setTelaCompartilhada(
            [...room.localParticipant.trackPublications.values()].some(
              (publicacao) => publicacao.source === Track.Source.ScreenShare,
            ),
          );

          const tracksVisiveis = participantes.flatMap(({ participante, local }) =>
              [...participante.trackPublications.values()]
                .filter(
                  (publicacao) =>
                    isVisibleTrackPublication(publicacao, Track.Kind.Video),
                )
                .map((publicacao) => ({
                  track: publicacao.track,
                  sid: publicacao.trackSid,
                  nome: local ? "Você" : participante.name || participante.identity,
                  local,
                  fotoPerfil: local
                    ? dadosToken.fotoPerfil || null
                    : obterFotoPerfil(participante.metadata),
                  compartilhandoTela:
                    publicacao.source === Track.Source.ScreenShare,
                })),
          );
          setTracks(tracksVisiveis);
          setFocoTrackSid((sid) =>
            tracksVisiveis.some((item) => item.sid === sid) ? sid : null,
          );
          setAudioTracks(
            [...room.remoteParticipants.values()].flatMap((participante) =>
              [...participante.trackPublications.values()]
                .filter(
                  (publicacao) =>
                    isVisibleTrackPublication(publicacao, Track.Kind.Audio),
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
        room.on(RoomEvent.TrackMuted, atualizarTracks);
        room.on(RoomEvent.TrackUnmuted, atualizarTracks);
        room.on(RoomEvent.LocalTrackPublished, atualizarTracks);
        room.on(RoomEvent.LocalTrackUnpublished, atualizarTracks);
        room.on(RoomEvent.ParticipantConnected, atualizarTracks);
        room.on(RoomEvent.ParticipantDisconnected, atualizarTracks);
        room.on(RoomEvent.ParticipantMetadataChanged, atualizarTracks);
        const publicarMensagemQuadro = (dados, destinatarios) =>
          room.localParticipant.publishData(
            new TextEncoder().encode(JSON.stringify(dados)),
            {
              reliable: true,
              ...(destinatarios
                ? { destinationIdentities: destinatarios }
                : {}),
            },
          );

        const enviarSnapshotQuadro = async (destinatario, requestId) => {
          const snapshotId = gerarId();
          const bytes = new TextEncoder().encode(
            JSON.stringify(boardStateRef.current),
          );
          const total = Math.max(1, Math.ceil(bytes.length / TAMANHO_PARTE_QUADRO));
          if (total > 512) {
            throw new Error("O quadro está grande demais para ser sincronizado.");
          }

          for (let indice = 0; indice < total; indice += 1) {
            const parte = bytes.slice(
              indice * TAMANHO_PARTE_QUADRO,
              (indice + 1) * TAMANHO_PARTE_QUADRO,
            );
            await publicarMensagemQuadro(
              {
                type: "board:snapshot-chunk",
                requestId,
                snapshotId,
                indice,
                total,
                dados: converterBase64(parte),
              },
              [destinatario],
            );
          }

          for (const imagem of boardStateRef.current.images) {
            const asset = imageAssets.get(imagem.id);
            if (!asset) {
              continue;
            }
            atualizarTransferenciaImagem(imagem.id, {
              status: "enviando",
              progress: 0,
            });
            await enviarArquivoImagem(
              room,
              imagem.id,
              asset.blob,
              [destinatario],
              (progress) =>
                atualizarTransferenciaImagem(imagem.id, {
                  status: "enviando",
                  progress,
                }),
            );
            atualizarTransferenciaImagem(imagem.id, {
              status: "concluida",
              progress: 1,
            });
          }
        };

        room.on(RoomEvent.DataReceived, (payload, participante) => {
          try {
            const recebido = JSON.parse(new TextDecoder().decode(payload));

            if (
              (recebido.type === "chat" || !recebido.type) &&
              typeof recebido.texto === "string"
            ) {
              setMensagens((atuais) => [
                ...atuais,
                {
                  id: `${Date.now()}-${Math.random()}`,
                  nome: participante?.name || participante?.identity || "Participante",
                  fotoPerfil: obterFotoPerfil(participante?.metadata),
                  texto: recebido.texto,
                },
              ]);
              return;
            }

            if (
              recebido.type === "board:operation" &&
              recebido.operation &&
              typeof recebido.operation === "object"
            ) {
              atualizarEstadoQuadro((atual) =>
                applyBoardOperation(atual, recebido.operation),
              );
              return;
            }

            if (
              recebido.type === "board:snapshot-request" &&
              typeof recebido.requestId === "string" &&
              participante?.identity
            ) {
              void enviarSnapshotQuadro(
                participante.identity,
                recebido.requestId,
              ).catch((error) =>
                setErro(
                  error.message || "Não foi possível sincronizar o quadro.",
                ),
              );
              return;
            }

            if (
              recebido.type === "board:snapshot-chunk" &&
              typeof recebido.requestId === "string" &&
              boardSyncRequestsRef.current.get(recebido.requestId) > Date.now() &&
              typeof recebido.snapshotId === "string" &&
              Number.isInteger(recebido.indice) &&
              Number.isInteger(recebido.total) &&
              recebido.total > 0 &&
              recebido.total <= 512 &&
              recebido.indice >= 0 &&
              recebido.indice < recebido.total &&
              typeof recebido.dados === "string" &&
              recebido.dados.length <= 9000
            ) {
              let snapshot = boardSnapshotChunksRef.current.get(
                recebido.snapshotId,
              );
              if (!snapshot) {
                if (boardSnapshotChunksRef.current.size >= 16) {
                  return;
                }
                snapshot = {
                  total: recebido.total,
                  partes: new Array(recebido.total),
                  recebidas: 0,
                };
                boardSnapshotChunksRef.current.set(
                  recebido.snapshotId,
                  snapshot,
                );
              }
              if (
                snapshot.total !== recebido.total ||
                snapshot.partes[recebido.indice] !== undefined
              ) {
                return;
              }

              snapshot.partes[recebido.indice] = recebido.dados;
              snapshot.recebidas += 1;
              if (snapshot.recebidas === snapshot.total) {
                const dadosBase64 = snapshot.partes.join("");
                const conteudo = new TextDecoder().decode(
                  decodificarBase64(dadosBase64),
                );
                const dadosQuadro = JSON.parse(conteudo);
                atualizarEstadoQuadro((atual) =>
                  mergeBoardSnapshot(atual, dadosQuadro),
                );
                boardSnapshotChunksRef.current.delete(recebido.snapshotId);
              }
            }
          } catch {
            setErro("Uma mensagem recebida da sala não pode ser exibida.");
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
        const requestId = gerarId();
        boardSyncRequestsRef.current.set(requestId, Date.now() + 20000);
        boardSyncTimer = setTimeout(() => {
          boardSyncRequestsRef.current.delete(requestId);
        }, 20000);
        try {
          await publicarMensagemQuadro({
            type: "board:snapshot-request",
            requestId,
          });
        } catch (error) {
          setErro(error.message || "Não foi possível solicitar a sincronização do quadro.");
        }

        try {
          await room.localParticipant.setCameraEnabled(true);
          setCameraAtiva(true);
        } catch {
          setCameraAtiva(false);
          setErro("Câmera indisponível. Verifique a permissão do navegador.");
        }

        try {
          await room.localParticipant.setMicrophoneEnabled(true);
          setMicrofoneAtivo(true);
        } catch {
          setMicrofoneAtivo(false);
          setErro("Microfone indisponível. Verifique a permissão do navegador.");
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
      clearTimeout(boardSyncTimer);
      roomRef.current?.unregisterByteStreamHandler(TOPICO_IMAGEM_QUADRO);
      roomRef.current?.disconnect();
      roomRef.current = null;
      for (const asset of imageAssets.values()) {
        URL.revokeObjectURL(asset.url);
      }
      imageAssets.clear();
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
      setErro(error.message || "Não foi possível alterar o microfone.");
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
      setErro(error.message || "Não foi possível alterar a câmera.");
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
      setErro(error.message || "Não foi possível compartilhar a tela.");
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
        new TextEncoder().encode(JSON.stringify({ type: "chat", texto })),
        { reliable: true },
      );
      setMensagens((atuais) => [
        ...atuais,
        {
          id: `${Date.now()}-${Math.random()}`,
          nome: "Você",
          texto,
        },
      ]);
      setMensagem("");
    } catch (error) {
      setErro(error.message || "Não foi possível enviar a mensagem.");
    }
  }

  async function sairDaAula() {
    await roomRef.current?.disconnect();
    navigate(
      aula?.monitorId ? `/perfil-monitor/${aula.monitorId}` : "/",
      { replace: true },
    );
  }

  function alternarFocoTrack(sid) {
    setFocoTrackSid((atual) => (atual === sid ? null : sid));
    setQuadroAberto(false);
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
          <section
            className={`videoaula-stage${focoTrackSid ? " videoaula-stage-focused" : ""}${quadroAberto ? " videoaula-stage-board-open" : ""}`}
            aria-label={quadroAberto ? "Quadro da videoaula" : "Transmissão da videoaula"}
          >
            {quadroAberto && (
              <QuadroColaborativo
                estado={estadoQuadro}
                imageUrls={imageUrls}
                transferenciasImagem={transferenciasImagem}
                onOperacao={publicarOperacaoQuadro}
                onAdicionarImagem={adicionarImagemQuadro}
                onAviso={setErro}
                onVoltar={() => setQuadroAberto(false)}
              />
            )}
            {!quadroAberto && estado === "connecting" && (
              <div className="videoaula-placeholder">
                <span className="videoaula-loading-indicator" aria-hidden="true" />
                <p>Conectando à sala...</p>
              </div>
            )}
            {!quadroAberto && estado === "error" && (
              <p className="videoaula-placeholder">
                Não foi possível entrar na sala. Confira a mensagem acima.
              </p>
            )}
            {!quadroAberto && estado === "connected" && tracks.length === 0 && (
              <div className="videoaula-placeholder">
                <span className="videoaula-empty-camera" aria-hidden="true">
                  <IconeControle tipo="camera" ativo={false} />
                </span>
                <p>Aguardando vídeo dos participantes...</p>
              </div>
            )}
            {!quadroAberto &&
              tracks
                .filter((item) => !focoTrackSid || item.sid === focoTrackSid)
                .map((item) => (
                  <VideoTrack
                    key={item.sid}
                    item={item}
                    focused={item.sid === focoTrackSid}
                    onFocusToggle={alternarFocoTrack}
                  />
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
                  <li key={participante.id}>
                    <FotoPerfil
                      foto={participante.fotoPerfil}
                      nome={participante.nome}
                      className="videoaula-participant-avatar"
                    />
                    {participante.nome}
                  </li>
                ))}
              </ul>
            </div>
            <div className="videoaula-messages" aria-live="polite">
              {mensagens.map((item) => (
                <p className="videoaula-message" key={item.id}>
                  <span className="videoaula-message-author">
                    <FotoPerfil
                      foto={item.fotoPerfil}
                      nome={item.nome}
                      className="videoaula-message-avatar"
                    />
                    <strong>{item.nome}</strong>
                  </span>
                  <span>{item.texto}</span>
                </p>
              ))}
              {mensagens.length === 0 && (
                <p className="videoaula-empty-chat">As mensagens não ficam salvas.</p>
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
            <BotaoControle
              id="abrir-quadro"
              label={quadroAberto ? "Voltar aos vídeos" : "Abrir quadro colaborativo"}
              tipo="quadro"
              pressed={quadroAberto}
              aria-expanded={quadroAberto}
              aria-controls="videoaula-board"
              className={quadroAberto ? "videoaula-control-active" : ""}
              onClick={() => {
                setQuadroAberto((aberto) => !aberto);
                setFocoTrackSid(null);
              }}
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

function Videoaula() {
  const { id } = useParams();
  return <VideoaulaSala key={id} id={id} />;
}

export default Videoaula;
