import { useEffect, useRef, useState } from "react";
import "./VideoaulaBoard.css";

const CORES_QUADRO = ["#38bdf8", "#facc15", "#fb7185", "#f8fafc"];
const MAX_PONTOS = 180;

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

function QuadroColaborativo({ estado, onOperacao, onVoltar }) {
  const canvasRef = useRef(null);
  const desenhoRef = useRef(() => {});
  const gestoRef = useRef(null);
  const notaInputRef = useRef(null);
  const [ferramenta, setFerramenta] = useState("pan");
  const [cor, setCor] = useState(CORES_QUADRO[0]);
  const [visualizacao, setVisualizacao] = useState({ x: 0, y: 0, escala: 1 });
  const [desenhoAtual, setDesenhoAtual] = useState(null);
  const [editorNota, setEditorNota] = useState(null);
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 });
  const editorNotaId = editorNota?.id;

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
    if (editorNotaId) {
      notaInputRef.current?.focus();
    }
  }, [editorNotaId]);

  function pontoNoQuadro(event) {
    const retangulo = canvasRef.current.getBoundingClientRect();
    return {
      x: (event.clientX - retangulo.left - visualizacao.x) / visualizacao.escala,
      y: (event.clientY - retangulo.top - visualizacao.y) / visualizacao.escala,
    };
  }

  function apagarNoPonto(ponto) {
    const nota = estado.notes.find(
      (item) =>
        ponto.x >= item.x - 12 &&
        ponto.x <= item.x + 192 &&
        ponto.y >= item.y - 12 &&
        ponto.y <= item.y + 132,
    );
    if (nota) {
      onOperacao({ type: "element:delete", id: nota.id });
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
    if (ferramenta === "nota") {
      setEditorNota({
        id: gerarId(),
        x: ponto.x,
        y: ponto.y,
        text: "",
        nova: true,
      });
      setFerramenta("pan");
      return;
    }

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

    gestoRef.current = {
      tipo: "pan",
      x: event.clientX,
      y: event.clientY,
      visualizacao,
    };
  }

  function moverGesto(event) {
    const gesto = gestoRef.current;
    if (!gesto) {
      return;
    }

    if (gesto.tipo === "desenhar") {
      const ponto = pontoNoQuadro(event);
      const anterior = gesto.pontos[gesto.pontos.length - 1];
      if (Math.hypot(ponto.x - anterior.x, ponto.y - anterior.y) < 1.5) {
        return;
      }
      gesto.pontos = [...gesto.pontos, ponto];
      setDesenhoAtual({ ...gesto.traco, points: gesto.pontos });
    } else if (gesto.tipo === "apagar") {
      apagarNoPonto(pontoNoQuadro(event));
    } else {
      setVisualizacao({
        ...gesto.visualizacao,
        x: gesto.visualizacao.x + event.clientX - gesto.x,
        y: gesto.visualizacao.y + event.clientY - gesto.y,
      });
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
    }
    gestoRef.current = null;
    setDesenhoAtual(null);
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

  function salvarNota(event) {
    event.preventDefault();
    const texto = editorNota?.text.trim();
    if (!texto) {
      setEditorNota(null);
      return;
    }

    onOperacao({
      type: "note:upsert",
      note: {
        id: editorNota.id,
        x: editorNota.x,
        y: editorNota.y,
        text: texto.slice(0, 500),
        updatedAt: Date.now(),
      },
    });
    setEditorNota(null);
  }

  const notaEditorEsquerda = Math.min(
    Math.max(8, visualizacao.x + (editorNota?.x || 0) * visualizacao.escala),
    Math.max(8, tamanho.largura - 232),
  );
  const notaEditorTopo = Math.min(
    Math.max(8, visualizacao.y + (editorNota?.y || 0) * visualizacao.escala),
    Math.max(8, tamanho.altura - 190),
  );

  return (
    <section
      className="videoaula-board"
      id="videoaula-board"
      aria-label="Quadro colaborativo"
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
      >
        <canvas
          ref={canvasRef}
          className="videoaula-board-canvas"
          aria-label="Área de desenho compartilhada"
          onPointerDown={iniciarGesto}
          onPointerMove={moverGesto}
          onPointerUp={finalizarGesto}
          onPointerCancel={finalizarGesto}
          onWheel={ampliarNoCursor}
        />
        {estado.notes.map((nota) => (
          <button
            className="videoaula-board-note"
            key={nota.id}
            style={{
              left: visualizacao.x + nota.x * visualizacao.escala,
              top: visualizacao.y + nota.y * visualizacao.escala,
              width: 184 * visualizacao.escala,
              fontSize: 13 * visualizacao.escala,
            }}
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() =>
              ferramenta === "apagar"
                ? onOperacao({ type: "element:delete", id: nota.id })
                : setEditorNota({
                    ...nota,
                    nova: false,
                  })
            }
          >
            {nota.text}
          </button>
        ))}
        {editorNota && (
          <form
            className="videoaula-board-note-editor"
            style={{ left: notaEditorEsquerda, top: notaEditorTopo }}
            onPointerDown={(event) => event.stopPropagation()}
            onSubmit={salvarNota}
          >
            <textarea
              ref={notaInputRef}
              aria-label="Texto da nota"
              maxLength={500}
              value={editorNota.text}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setEditorNota(null);
                }
              }}
              onChange={(event) =>
                setEditorNota((atual) => ({ ...atual, text: event.target.value }))
              }
              placeholder="Escreva uma nota..."
            />
            <div>
              <button type="button" onClick={() => setEditorNota(null)}>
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
      </div>

      <footer className="videoaula-board-toolbar" aria-label="Ferramentas do quadro">
        <button
          type="button"
          aria-pressed={ferramenta === "pan"}
          onClick={() => setFerramenta("pan")}
        >
          Mover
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
