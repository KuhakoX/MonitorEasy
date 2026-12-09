import { useEffect, useRef, useState } from "react";
import { validarArquivoImagem } from "./boardState.js";
import "./VideoaulaBoard.css";

const CORES_QUADRO = ["#38bdf8", "#facc15", "#fb7185", "#f8fafc"];
const MAX_PONTOS = 180;
const MAX_TEXTO = 500;

function limitarPontos(pontos) {
  if (pontos.length <= MAX_PONTOS) {
    return pontos;
  }

  const intervalo = (pontos.length - 1) / (MAX_PONTOS - 1);
  return Array.from({ length: MAX_PONTOS }, (_, index) =>
    pontos[Math.round(index * intervalo)],
  );
}

function gerarId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}

function timestampAtual() {
  return Date.now();
}

function distanciaPontoSegmento(ponto, inicio, fim) {
  const dx = fim.x - inicio.x;
  const dy = fim.y - inicio.y;
  const comprimento = dx * dx + dy * dy;
  const proporcao =
    comprimento === 0
      ? 0
      : Math.min(
          1,
          Math.max(
            0,
            ((ponto.x - inicio.x) * dx + (ponto.y - inicio.y) * dy) /
              comprimento,
          ),
        );
  const x = inicio.x + proporcao * dx;
  const y = inicio.y + proporcao * dy;
  return Math.hypot(ponto.x - x, ponto.y - y);
}

function IconeRedimensionar() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M5 11h6V5M5 11l6-6" />
    </svg>
  );
}

function QuadroColaborativo({
  estado,
  imageUrls,
  transferenciasImagem,
  onOperacao,
  onAdicionarImagem,
  onAviso,
  onVoltar,
}) {
  const canvasRef = useRef(null);
  const boardRef = useRef(null);
  const desenhoRef = useRef(() => {});
  const gestoRef = useRef(null);
  const editorInputRef = useRef(null);
  const ultimoPontoRef = useRef(null);
  const [ferramenta, setFerramenta] = useState("pan");
  const [cor, setCor] = useState(CORES_QUADRO[0]);
  const [visualizacao, setVisualizacao] = useState({ x: 0, y: 0, escala: 1 });
  const [desenhoAtual, setDesenhoAtual] = useState(null);
  const [editor, setEditor] = useState(null);
  const [elementoSelecionado, setElementoSelecionado] = useState(null);
  const [previaElemento, setPreviaElemento] = useState(null);
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 });
  const editorId = editor?.id;

  const desenharCanvas = () => {
    const canvas = canvasRef.current;
    const contexto = canvas?.getContext("2d");
    if (!canvas || !contexto) {
      return;
    }

    const proporcao = window.devicePixelRatio || 1;
    contexto.setTransform(proporcao, 0, 0, proporcao, 0, 0);
    contexto.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    contexto.setTransform(
      proporcao * visualizacao.escala,
      0,
      0,
      proporcao * visualizacao.escala,
      proporcao * visualizacao.x,
      proporcao * visualizacao.y,
    );

    const desenharTraco = (traco) => {
      if (!traco.points.length) {
        return;
      }

      contexto.beginPath();
      contexto.strokeStyle = traco.color;
      contexto.lineWidth = 3;
      contexto.lineCap = "round";
      contexto.lineJoin = "round";
      contexto.moveTo(traco.points[0].x, traco.points[0].y);
      for (const ponto of traco.points.slice(1)) {
        contexto.lineTo(ponto.x, ponto.y);
      }
      if (traco.points.length === 1) {
        contexto.lineTo(traco.points[0].x + 0.1, traco.points[0].y + 0.1);
      }
      contexto.stroke();
    };

    estado.strokes.forEach(desenharTraco);
    if (desenhoAtual) {
      desenharTraco(desenhoAtual);
    }
  };
  useEffect(() => {
    desenhoRef.current = desenharCanvas;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const observarTamanho = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const proporcao = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * proporcao);
      canvas.height = Math.round(height * proporcao);
      setTamanho({ largura: width, altura: height });
      desenhoRef.current();
    };

    const observer = new ResizeObserver(observarTamanho);
    observer.observe(canvas);
    observarTamanho();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    desenhoRef.current();
  }, [estado, visualizacao, desenhoAtual]);

  useEffect(() => {
    if (editorId) {
      editorInputRef.current?.focus();
    }
  }, [editorId]);

  useEffect(() => {
    if (!elementoSelecionado || editor) {
      return undefined;
    }

    function excluirSelecionado(event) {
      if (event.key !== "Delete" || event.defaultPrevented) {
        return;
      }

      const alvo = event.target;
      if (
        alvo instanceof HTMLElement &&
        (alvo.isContentEditable ||
          alvo.closest("input, textarea, select, [contenteditable='true']"))
      ) {
        return;
      }

      const colecao =
        elementoSelecionado.tipo === "nota"
          ? estado.notes
          : elementoSelecionado.tipo === "texto"
            ? estado.texts
            : elementoSelecionado.tipo === "imagem"
              ? estado.images
              : [];
      if (!colecao.some((item) => item.id === elementoSelecionado.id)) {
        setElementoSelecionado(null);
        return;
      }

      event.preventDefault();
      onOperacao({
        type: "element:delete",
        id: elementoSelecionado.id,
      });
      setElementoSelecionado(null);
    }

    window.addEventListener("keydown", excluirSelecionado);
    return () => window.removeEventListener("keydown", excluirSelecionado);
  }, [elementoSelecionado, editor, estado, onOperacao]);

  function pontoNoQuadro(event) {
    const retangulo = canvasRef.current.getBoundingClientRect();
    return {
      x: (event.clientX - retangulo.left - visualizacao.x) / visualizacao.escala,
      y: (event.clientY - retangulo.top - visualizacao.y) / visualizacao.escala,
    };
  }

  function pontoCentral() {
    return {
      x: (tamanho.largura / 2 - visualizacao.x) / visualizacao.escala,
      y: (tamanho.altura / 2 - visualizacao.y) / visualizacao.escala,
    };
  }

  function abrirEditor(tipo, item) {
    setEditor({
      tipo,
      id: item?.id || gerarId(),
      x: item?.x ?? pontoCentral().x,
      y: item?.y ?? pontoCentral().y,
      text: item?.text || "",
      color: item?.color || cor,
    });
  }

  async function adicionarArquivoImagem(file, ponto) {
    const erro = validarArquivoImagem(file);
    if (erro) {
      onAviso(erro);
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const ajuste = Math.min(1, 480 / bitmap.width, 340 / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * ajuste));
      const height = Math.max(1, Math.round(bitmap.height * ajuste));
      bitmap.close();
      await onAdicionarImagem(file, {
        x: ponto.x,
        y: ponto.y,
        width,
        height,
      });
    } catch (error) {
      onAviso(error.message || "Não foi possível abrir esta imagem.");
    }
  }

  function adicionarArquivosImagem(files, ponto) {
    [...files].forEach((file, index) => {
      void adicionarArquivoImagem(file, {
        x: ponto.x + index * 24,
        y: ponto.y + index * 24,
      });
    });
  }

  function colarImagem(event) {
    const alvo = event.target;
    if (
      alvo instanceof HTMLElement &&
      alvo.closest("input, textarea, [contenteditable='true']")
    ) {
      return;
    }

    const imagens = [...(event.clipboardData?.items || [])]
      .filter((item) => item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (!imagens.length) {
      return;
    }

    event.preventDefault();
    adicionarArquivosImagem(
      imagens,
      ultimoPontoRef.current || pontoCentral(),
    );
  }

  function soltarImagem(event) {
    event.preventDefault();
    if (!event.dataTransfer.files.length) {
      return;
    }
    adicionarArquivosImagem(
      event.dataTransfer.files,
      pontoNoQuadro(event),
    );
  }

  function apagarNoPonto(ponto) {
    const nota = estado.notes.find(
      (item) =>
        ponto.x >= item.x - 12 &&
        ponto.x <= item.x + 192 &&
        ponto.y >= item.y - 12 &&
        ponto.y <= item.y + 132,
    );
    const texto = estado.texts.find(
      (item) =>
        ponto.x >= item.x - 12 &&
        ponto.x <= item.x + 280 &&
        ponto.y >= item.y - 12 &&
        ponto.y <= item.y + 72,
    );
    const imagem = estado.images.find(
      (item) =>
        ponto.x >= item.x &&
        ponto.x <= item.x + item.width &&
        ponto.y >= item.y &&
        ponto.y <= item.y + item.height,
    );
    const alvo = nota || texto || imagem;

    if (alvo) {
      onOperacao({ type: "element:delete", id: alvo.id });
      setElementoSelecionado(null);
      return;
    }

    const traco = estado.strokes.find((item) => {
      for (let index = 0; index < item.points.length; index += 1) {
        const anterior = item.points[Math.max(index - 1, 0)];
        if (
          distanciaPontoSegmento(ponto, anterior, item.points[index]) <=
          12 / visualizacao.escala
        ) {
          return true;
        }
      }
      return false;
    });

    if (traco) {
      onOperacao({ type: "element:delete", id: traco.id });
    }
  }

  function iniciarGesto(event) {
    if (event.button !== 0) {
      return;
    }

    const ponto = pontoNoQuadro(event);
    ultimoPontoRef.current = ponto;
    if (ferramenta === "nota" || ferramenta === "texto") {
      abrirEditor(ferramenta, { ...ponto });
      setFerramenta("pan");
      return;
    }

    event.currentTarget.focus?.();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (ferramenta === "desenhar") {
      const traco = { id: gerarId(), points: [ponto], color: cor };
      gestoRef.current = { tipo: "desenhar", pontos: traco.points, traco };
      setDesenhoAtual(traco);
      return;
    }

    if (ferramenta === "apagar") {
      gestoRef.current = { tipo: "apagar" };
      apagarNoPonto(ponto);
      return;
    }

    setElementoSelecionado(null);
    gestoRef.current = {
      tipo: "pan",
      x: event.clientX,
      y: event.clientY,
      visualizacao,
    };
  }

  function iniciarMovimento(event, tipoVista, tipoOperacao, item) {
    event.stopPropagation();
    if (event.button !== 0 || ferramenta === "apagar") {
      return;
    }

    const ponto = pontoNoQuadro(event);
    setElementoSelecionado({ tipo: tipoVista, id: item.id });
    event.currentTarget.setPointerCapture(event.pointerId);
    gestoRef.current = {
      tipo: "mover-elemento",
      elementoTipo: tipoVista,
      operacaoTipo: tipoOperacao,
      id: item.id,
      pontoInicial: ponto,
      xInicial: item.x,
      yInicial: item.y,
      widthInicial: item.width,
      heightInicial: item.height,
    };
  }

  function iniciarRedimensionamento(event, imagem) {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0) {
      return;
    }

    const ponto = pontoNoQuadro(event);
    setElementoSelecionado({ tipo: "imagem", id: imagem.id });
    event.currentTarget.setPointerCapture(event.pointerId);
    gestoRef.current = {
      tipo: "redimensionar-imagem",
      id: imagem.id,
      pontoInicial: ponto,
      widthInicial: imagem.width,
      heightInicial: imagem.height,
    };
  }

  function moverGesto(event) {
    const ponto = pontoNoQuadro(event);
    ultimoPontoRef.current = ponto;
    const gesto = gestoRef.current;
    if (!gesto) {
      return;
    }

    if (gesto.tipo === "desenhar") {
      const anterior = gesto.pontos[gesto.pontos.length - 1];
      if (Math.hypot(ponto.x - anterior.x, ponto.y - anterior.y) < 1.5) {
        return;
      }
      gesto.pontos = [...gesto.pontos, ponto];
      setDesenhoAtual({ ...gesto.traco, points: gesto.pontos });
    } else if (gesto.tipo === "apagar") {
      apagarNoPonto(ponto);
    } else if (gesto.tipo === "pan") {
      setVisualizacao({
        ...gesto.visualizacao,
        x: gesto.visualizacao.x + event.clientX - gesto.x,
        y: gesto.visualizacao.y + event.clientY - gesto.y,
      });
    } else if (gesto.tipo === "mover-elemento") {
      const previa = {
        tipo: gesto.elementoTipo,
        id: gesto.id,
        x: gesto.xInicial + ponto.x - gesto.pontoInicial.x,
        y: gesto.yInicial + ponto.y - gesto.pontoInicial.y,
      };
      gesto.previa = previa;
      setPreviaElemento(previa);
    } else if (gesto.tipo === "redimensionar-imagem") {
      const width = Math.max(
        80,
        gesto.widthInicial + ponto.x - gesto.pontoInicial.x,
      );
      const escala = width / gesto.widthInicial;
      const previa = {
        tipo: "imagem",
        id: gesto.id,
        width,
        height: gesto.heightInicial * escala,
      };
      gesto.previa = previa;
      setPreviaElemento(previa);
    }
  }

  function finalizarGesto() {
    const gesto = gestoRef.current;
    if (gesto?.tipo === "desenhar") {
      onOperacao({
        type: "stroke:add",
        stroke: {
          ...gesto.traco,
          points: limitarPontos(gesto.pontos),
        },
      });
    } else if (gesto?.tipo === "mover-elemento" && gesto.previa) {
      onOperacao({
        type: `${gesto.operacaoTipo}:move`,
        id: gesto.id,
        x: gesto.previa.x,
        y: gesto.previa.y,
        updatedAt: timestampAtual(),
      });
    } else if (gesto?.tipo === "redimensionar-imagem" && gesto.previa) {
      onOperacao({
        type: "image:resize",
        id: gesto.id,
        width: gesto.previa.width,
        height: gesto.previa.height,
        updatedAt: timestampAtual(),
      });
    }
    gestoRef.current = null;
    setDesenhoAtual(null);
    setPreviaElemento(null);
  }

  function aplicarZoom(fator, ancora) {
    setVisualizacao((atual) => {
      const escala = Math.min(3, Math.max(0.25, atual.escala * fator));
      const x = ancora?.x ?? tamanho.largura / 2;
      const y = ancora?.y ?? tamanho.altura / 2;
      const mundoX = (x - atual.x) / atual.escala;
      const mundoY = (y - atual.y) / atual.escala;
      return {
        escala,
        x: x - mundoX * escala,
        y: y - mundoY * escala,
      };
    });
  }

  function ampliarNoCursor(event) {
    event.preventDefault();
    const retangulo = canvasRef.current.getBoundingClientRect();
    aplicarZoom(event.deltaY < 0 ? 1.12 : 1 / 1.12, {
      x: event.clientX - retangulo.left,
      y: event.clientY - retangulo.top,
    });
  }

  function salvarEditor(event) {
    event.preventDefault();
    const texto = editor?.text.trim().slice(0, MAX_TEXTO);
    if (!texto) {
      setEditor(null);
      return;
    }

    if (editor.tipo === "nota") {
      onOperacao({
        type: "note:upsert",
        note: {
          id: editor.id,
          x: editor.x,
          y: editor.y,
          text: texto,
          updatedAt: Date.now(),
        },
      });
    } else {
      onOperacao({
        type: "text:upsert",
        text: {
          id: editor.id,
          x: editor.x,
          y: editor.y,
          text: texto,
          color: editor.color,
          updatedAt: Date.now(),
        },
      });
    }
    setEditor(null);
  }

  function visualizarElemento(tipo, item) {
    if (previaElemento?.tipo !== tipo || previaElemento.id !== item.id) {
      return item;
    }
    return { ...item, ...previaElemento };
  }

  function selecionarOuApagar(tipo, item) {
    if (ferramenta === "apagar") {
      onOperacao({ type: "element:delete", id: item.id });
      setElementoSelecionado(null);
      return;
    }
    setElementoSelecionado({ tipo, id: item.id });
  }

  const editorEsquerda = Math.min(
    Math.max(8, visualizacao.x + (editor?.x || 0) * visualizacao.escala),
    Math.max(8, tamanho.largura - 232),
  );
  const editorTopo = Math.min(
    Math.max(8, visualizacao.y + (editor?.y || 0) * visualizacao.escala),
    Math.max(8, tamanho.altura - 190),
  );

  return (
    <section
      ref={boardRef}
      className="videoaula-board"
      id="videoaula-board"
      aria-label="Quadro colaborativo"
      onPaste={colarImagem}
    >
      <header className="videoaula-board-header">
        <div>
          <h2>Quadro colaborativo</h2>
          <p>As alterações são temporárias e compartilhadas nesta sala.</p>
        </div>
        <button
          className="videoaula-board-return"
          type="button"
          onClick={onVoltar}
        >
          Voltar aos vídeos
        </button>
      </header>

      <div
        className={`videoaula-board-surface videoaula-board-tool-${ferramenta}`}
        style={{
          backgroundPosition: `${visualizacao.x}px ${visualizacao.y}px`,
          backgroundSize: `${24 * visualizacao.escala}px ${24 * visualizacao.escala}px`,
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={soltarImagem}
      >
        <canvas
          ref={canvasRef}
          className="videoaula-board-canvas"
          aria-label="Área de desenho compartilhada"
          tabIndex={0}
          onPointerDown={iniciarGesto}
          onPointerMove={moverGesto}
          onPointerUp={finalizarGesto}
          onPointerCancel={finalizarGesto}
          onWheel={ampliarNoCursor}
        />
        {estado.notes.map((itemOriginal) => {
          const nota = visualizarElemento("nota", itemOriginal);
          const selecionada =
            elementoSelecionado?.tipo === "nota" &&
            elementoSelecionado.id === nota.id;
          return (
            <div
              className={`videoaula-board-note${selecionada ? " is-selected" : ""}`}
              key={nota.id}
              style={{
                left: visualizacao.x + nota.x * visualizacao.escala,
                top: visualizacao.y + nota.y * visualizacao.escala,
                width: 184 * visualizacao.escala,
                fontSize: 13 * visualizacao.escala,
              }}
            >
              <button
                className="videoaula-board-note-content"
                type="button"
                onPointerDown={(event) =>
                  iniciarMovimento(event, "nota", "note", nota)
                }
                onPointerMove={moverGesto}
                onPointerUp={finalizarGesto}
                onPointerCancel={finalizarGesto}
                onClick={() => selecionarOuApagar("nota", nota)}
                onDoubleClick={() => abrirEditor("nota", nota)}
              >
                {nota.text}
              </button>
            </div>
          );
        })}
        {estado.texts.map((itemOriginal) => {
          const texto = visualizarElemento("texto", itemOriginal);
          const selecionado =
            elementoSelecionado?.tipo === "texto" &&
            elementoSelecionado.id === texto.id;
          return (
            <div
              className={`videoaula-board-text${selecionado ? " is-selected" : ""}`}
              key={texto.id}
              style={{
                left: visualizacao.x + texto.x * visualizacao.escala,
                top: visualizacao.y + texto.y * visualizacao.escala,
                fontSize: 16 * visualizacao.escala,
                color: texto.color,
              }}
            >
              <button
                className="videoaula-board-text-content"
                type="button"
                onPointerDown={(event) =>
                  iniciarMovimento(event, "texto", "text", texto)
                }
                onPointerMove={moverGesto}
                onPointerUp={finalizarGesto}
                onPointerCancel={finalizarGesto}
                onClick={() => selecionarOuApagar("texto", texto)}
                onDoubleClick={() => abrirEditor("texto", texto)}
              >
                {texto.text}
              </button>
            </div>
          );
        })}
        {estado.images.map((itemOriginal) => {
          const imagem = visualizarElemento("imagem", itemOriginal);
          const selecionada =
            elementoSelecionado?.tipo === "imagem" &&
            elementoSelecionado.id === imagem.id;
          const transferencia = transferenciasImagem[imagem.id];
          return (
            <div
              className={`videoaula-board-image${selecionada ? " is-selected" : ""}`}
              key={imagem.id}
              style={{
                left: visualizacao.x + imagem.x * visualizacao.escala,
                top: visualizacao.y + imagem.y * visualizacao.escala,
                width: imagem.width * visualizacao.escala,
                height: imagem.height * visualizacao.escala,
              }}
              onPointerDown={(event) =>
                iniciarMovimento(event, "imagem", "image", imagem)
              }
              onPointerMove={moverGesto}
              onPointerUp={finalizarGesto}
              onPointerCancel={finalizarGesto}
              onClick={() => selecionarOuApagar("imagem", imagem)}
            >
              {imageUrls[imagem.id] ? (
                <img
                  src={imageUrls[imagem.id]}
                  alt="Imagem no quadro"
                  draggable="false"
                />
              ) : (
                <div
                  className="videoaula-board-image-placeholder"
                  role="status"
                >
                  {transferencia?.error ||
                    (transferencia?.progress >= 0
                      ? `Recebendo imagem ${Math.round(transferencia.progress * 100)}%`
                      : "Carregando imagem...")}
                </div>
              )}
              {selecionada && (
                <button
                  className="videoaula-board-resize-handle"
                  type="button"
                  aria-label="Redimensionar imagem"
                  onPointerDown={(event) =>
                    iniciarRedimensionamento(event, imagem)
                  }
                  onPointerMove={moverGesto}
                  onPointerUp={finalizarGesto}
                  onPointerCancel={finalizarGesto}
                >
                  <IconeRedimensionar />
                </button>
              )}
            </div>
          );
        })}
        {editor && (
          <form
            className={`videoaula-board-editor videoaula-board-editor-${editor.tipo}`}
            style={{ left: editorEsquerda, top: editorTopo }}
            onPointerDown={(event) => event.stopPropagation()}
            onSubmit={salvarEditor}
          >
            <textarea
              ref={editorInputRef}
              aria-label={editor.tipo === "nota" ? "Texto da nota" : "Texto livre"}
              maxLength={MAX_TEXTO}
              value={editor.text}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setEditor(null);
                }
              }}
              onChange={(event) =>
                setEditor((atual) => ({ ...atual, text: event.target.value }))
              }
              placeholder={
                editor.tipo === "nota" ? "Escreva uma nota..." : "Digite um texto..."
              }
            />
            <div>
              <button type="button" onClick={() => setEditor(null)}>
                Cancelar
              </button>
              <button type="submit">Salvar</button>
            </div>
          </form>
        )}
        {ferramenta === "nota" && (
          <span className="videoaula-board-hint">
            Clique no quadro para posicionar uma nota
          </span>
        )}
        {ferramenta === "texto" && (
          <span className="videoaula-board-hint">
            Clique no quadro para posicionar um texto
          </span>
        )}
      </div>

      <footer className="videoaula-board-toolbar" aria-label="Ferramentas do quadro">
        <button
          type="button"
          aria-pressed={ferramenta === "pan"}
          onClick={() => setFerramenta("pan")}
        >
          Mover quadro
        </button>
        <button
          type="button"
          aria-pressed={ferramenta === "desenhar"}
          onClick={() => setFerramenta("desenhar")}
        >
          Desenhar
        </button>
        {CORES_QUADRO.map((itemCor) => (
          <button
            className="videoaula-board-color"
            key={itemCor}
            type="button"
            aria-label={`Usar cor ${itemCor}`}
            aria-pressed={cor === itemCor}
            style={{ "--board-color": itemCor }}
            onClick={() => {
              setCor(itemCor);
              setFerramenta("desenhar");
            }}
          />
        ))}
        <button
          type="button"
          aria-pressed={ferramenta === "apagar"}
          onClick={() => setFerramenta("apagar")}
        >
          Apagar
        </button>
        <button
          type="button"
          aria-pressed={ferramenta === "nota"}
          onClick={() => setFerramenta("nota")}
        >
          Nota
        </button>
        <button
          type="button"
          aria-pressed={ferramenta === "texto"}
          onClick={() => setFerramenta("texto")}
        >
          Texto
        </button>
        <span className="videoaula-board-toolbar-divider" aria-hidden="true" />
        <button
          type="button"
          aria-label="Diminuir zoom"
          onClick={() => aplicarZoom(1 / 1.2)}
        >
          −
        </button>
        <span className="videoaula-board-zoom">
          {Math.round(visualizacao.escala * 100)}%
        </span>
        <button
          type="button"
          aria-label="Aumentar zoom"
          onClick={() => aplicarZoom(1.2)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Centralizar quadro"
          onClick={() => setVisualizacao({ x: 0, y: 0, escala: 1 })}
        >
          Centralizar
        </button>
      </footer>
    </section>
  );
}

export default QuadroColaborativo;
