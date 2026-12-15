import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Header from "../../components/Header";
import FotoPerfil from "../../components/FotoPerfil";
import RatingStars from "../../components/RatingStars";
import { apiFetch, lerRespostaApi } from "../../lib/api";
import { invalidarUsuarioLocalSeSessaoExpirada } from "../../lib/session";
import "./PerfilMonitor.css";

const TIPOS_ARQUIVO_POR_EXTENSAO = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  txt: "text/plain",
  rtf: "application/rtf",
  doc: "application/msword",
  docx:
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx:
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
};

function obterTipoArquivo(file) {
  const extensao = file.name.split(".").pop()?.toLowerCase();
  return TIPOS_ARQUIVO_POR_EXTENSAO[extensao] || file.type;
}

function formatarTamanhoArquivo(bytes) {
  if (!Number.isFinite(Number(bytes))) {
    return "";
  }

  const tamanho = Number(bytes);
  return tamanho < 1024 * 1024
    ? `${Math.max(1, Math.round(tamanho / 1024))} KB`
    : `${(tamanho / (1024 * 1024)).toFixed(1)} MB`;
}

function ehImagemMaterial(material) {
  return typeof material?.contentType === "string" &&
    material.contentType.startsWith("image/");
}

function IconeArquivoMural({ contentType }) {
  const ehImagem = contentType?.startsWith("image/");
  const ehPdf = contentType === "application/pdf";
  const rotulo = ehPdf ? "PDF" : ehImagem ? "Imagem" : "Arquivo";

  return (
    <span
      className={`perfil-monitor-arquivo-icone ${
        ehPdf ? "pdf" : ehImagem ? "imagem" : "documento"
      }`}
      role="img"
      aria-label={`Arquivo ${rotulo}`}
    >
      <svg viewBox="0 0 32 32" aria-hidden="true">
        {ehImagem ? (
          <>
            <rect x="3" y="3" width="26" height="26" rx="4" />
            <circle cx="11" cy="11" r="2" />
            <path d="m5 24 7-7 5 5 4-4 6 6" />
          </>
        ) : (
          <>
            <path d="M7 2.5h12l7 7v20H7z" />
            <path d="M19 3v7h7M11 17h11M11 22h11" />
          </>
        )}
      </svg>
      <span>{rotulo}</span>
    </span>
  );
}

const ABAS_PERFIL = [
  { id: "calendario", rotulo: "Calendário" },
  { id: "mural", rotulo: "Mural" },
  { id: "avaliacoes", rotulo: "Avaliações" },
];

function PerfilMonitor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const hoje = new Date();
  const formularioMaterialRef = useRef(null);
  const arquivoMaterialInputRef = useRef(null);
  const previewArquivoRef = useRef(null);

  const [monitor, setMonitor] = useState(null);
  const [usuarioAtual, setUsuarioAtual] = useState(null);
  const [carregando, setCarregando] = useState(Boolean(id));
  const [idCarregado, setIdCarregado] = useState(null);
  const [salvandoAula, setSalvandoAula] = useState(false);
  const [aulaEditandoId, setAulaEditandoId] = useState(null);
  const [aulaExcluindoId, setAulaExcluindoId] = useState(null);
  const [modalAulaAberto, setModalAulaAberto] = useState(false);
  const [aulaDetalhes, setAulaDetalhes] = useState(null);
  const [erro, setErro] = useState("");
  const [erroMateriais, setErroMateriais] = useState("");
  const [erroAvaliacoes, setErroAvaliacoes] = useState("");
  const [mesAtual, setMesAtual] = useState(hoje.getMonth());
  const [anoAtual, setAnoAtual] = useState(hoje.getFullYear());
  const [dataSelecionada, setDataSelecionada] = useState("");
  const [horaSelecionada, setHoraSelecionada] = useState("");
  const [tituloAula, setTituloAula] = useState("");
  const [descricaoAula, setDescricaoAula] = useState("");
  const [limiteAlunos, setLimiteAlunos] = useState("10");
  const [aulas, setAulas] = useState([]);
  const [inscricaoAulaCarregando, setInscricaoAulaCarregando] = useState(false);
  const [erroInscricaoAula, setErroInscricaoAula] = useState("");
  const [materiais, setMateriais] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState("calendario");
  const [tituloMaterial, setTituloMaterial] = useState("");
  const [descricaoMaterial, setDescricaoMaterial] = useState("");
  const [arquivoMaterial, setArquivoMaterial] = useState(null);
  const [previewArquivo, setPreviewArquivo] = useState(null);
  const [previewsMateriais, setPreviewsMateriais] = useState({});
  const [salvandoMaterial, setSalvandoMaterial] = useState(false);
  const [materialRemovendoId, setMaterialRemovendoId] = useState(null);
  const [materialParaRemover, setMaterialParaRemover] = useState(null);
  const [erroExclusaoMaterial, setErroExclusaoMaterial] = useState("");
  const [avaliacoes, setAvaliacoes] = useState({
    average: 0,
    count: 0,
    reviews: [],
    myReview: null,
  });
  const [notaAvaliacao, setNotaAvaliacao] = useState("5");
  const [comentarioAvaliacao, setComentarioAvaliacao] = useState("");
  const [salvandoAvaliacao, setSalvandoAvaliacao] = useState(false);
  const [removendoAvaliacaoId, setRemovendoAvaliacaoId] = useState(null);

  useEffect(
    () => () => {
      if (previewArquivoRef.current) {
        URL.revokeObjectURL(previewArquivoRef.current);
      }
    },
    [],
  );

  const meses = [
    "Janeiro",
    "Fevereiro",
    "Marco",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];

  const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  useEffect(() => {
    let componenteAtivo = true;

    if (!id) {
      return undefined;
    }

    async function carregarPerfil() {
      try {
        const [respostaMonitor, respostaSessao] = await Promise.all([
          apiFetch(`/api/monitores/${id}`),
          apiFetch("/api/session"),
        ]);

        if (!respostaMonitor.ok) {
          throw new Error("Não foi possível carregar o perfil do monitor.");
        }

        const dadosMonitor = await lerRespostaApi(respostaMonitor);
        let usuario = null;
        let sessaoLocalExpirada = false;

        if (respostaSessao.ok) {
          const sessao = await lerRespostaApi(respostaSessao);
          usuario = sessao.usuario;
        } else if (respostaSessao.status !== 401) {
          const sessao = await lerRespostaApi(respostaSessao);
          throw new Error(sessao.error || "Não foi possível validar a sessão.");
        } else if (
          componenteAtivo &&
          invalidarUsuarioLocalSeSessaoExpirada(
            respostaSessao.status,
            localStorage,
          )
        ) {
          window.dispatchEvent(new Event("usuario-atualizado"));
          sessaoLocalExpirada = true;
        }

        if (componenteAtivo) {
          setMonitor(dadosMonitor);
          setUsuarioAtual(usuario);
          setAbaAtiva("calendario");
          setAulas([]);
          setMateriais([]);
          setAvaliacoes({
            average: 0,
            count: 0,
            reviews: [],
            myReview: null,
          });
          setErro("");
          setErroMateriais(
            sessaoLocalExpirada
              ? "Sua sessão expirou. Entre novamente para publicar materiais e acessar recursos privados."
              : "",
          );
          setErroAvaliacoes("");
        }

        if (usuario) {
          const secoes = [
            {
              caminho: `/api/monitores/${id}/aulas`,
              salvar: setAulas,
              erro: setErro,
              erroPadrao: "Não foi possível carregar as aulas.",
            },
            {
              caminho: `/api/monitores/${id}/materiais`,
              salvar: setMateriais,
              erro: setErroMateriais,
              erroPadrao: "Não foi possível carregar os materiais.",
            },
            {
              caminho: `/api/monitores/${id}/avaliacoes`,
              salvar: (dados) => {
                setAvaliacoes(dados);
                if (dados.myReview) {
                  setNotaAvaliacao(String(dados.myReview.nota));
                  setComentarioAvaliacao(dados.myReview.comentario);
                }
              },
              erro: setErroAvaliacoes,
              erroPadrao: "Não foi possível carregar as avaliações.",
            },
          ];

          await Promise.all(
            secoes.map(async (secao) => {
              try {
                const resposta = await apiFetch(secao.caminho);
                const dados = await lerRespostaApi(resposta);

                if (!resposta.ok) {
                  throw new Error(dados.error || secao.erroPadrao);
                }

                if (componenteAtivo) {
                  secao.salvar(dados);
                }
              } catch (error) {
                if (componenteAtivo) {
                  secao.erro(error.message || secao.erroPadrao);
                }
              }
            }),
          );
        }
      } catch (error) {
        if (componenteAtivo) {
          setMonitor(null);
          setUsuarioAtual(null);
          setAulas([]);
          setErro(error.message);
        }
      } finally {
        if (componenteAtivo) {
          setIdCarregado(id);
          setCarregando(false);
        }
      }
    }

    carregarPerfil();

    return () => {
      componenteAtivo = false;
    };
  }, [id]);

  useEffect(() => {
    let componenteAtivo = true;
    const imagens = materiais.filter(ehImagemMaterial);

    async function carregarPreviews() {
      const resultados = await Promise.all(
        imagens.map(async (material) => {
          try {
            const resposta = await apiFetch(
              `/api/monitores/${id}/materiais/${material.id}/download?inline=true`,
            );
            const resultado = await lerRespostaApi(resposta);

            if (!resposta.ok || !resultado.url) {
              throw new Error(
                resultado.error || "A API não retornou o endereço da prévia.",
              );
            }

            return [material.id, { url: resultado.url }];
          } catch (error) {
            return [
              material.id,
              { error: error.message || "Não foi possível carregar a prévia." },
            ];
          }
        }),
      );

      if (componenteAtivo) {
        setPreviewsMateriais(Object.fromEntries(resultados));
      }
    }

    carregarPreviews();

    return () => {
      componenteAtivo = false;
    };
  }, [id, materiais]);

  useEffect(() => {
    if (!modalAulaAberto && !aulaDetalhes) {
      return undefined;
    }

    function fecharComEscape(event) {
      if (event.key === "Escape") {
        setModalAulaAberto(false);
        setAulaDetalhes(null);
        setAulaEditandoId(null);
        setErro("");
      }
    }

    window.addEventListener("keydown", fecharComEscape);

    return () => {
      window.removeEventListener("keydown", fecharComEscape);
    };
  }, [modalAulaAberto, aulaDetalhes]);

  useEffect(() => {
    if (!materialParaRemover) {
      return undefined;
    }

    function fecharComEscape(event) {
      if (
        event.key === "Escape" &&
        materialRemovendoId !== materialParaRemover.id
      ) {
        setMaterialParaRemover(null);
        setErroExclusaoMaterial("");
      }
    }

    window.addEventListener("keydown", fecharComEscape);

    return () => {
      window.removeEventListener("keydown", fecharComEscape);
    };
  }, [materialParaRemover, materialRemovendoId]);

  function formatarData(ano, mes, dia) {
    const mesFormatado = String(mes + 1).padStart(2, "0");
    const diaFormatado = String(dia).padStart(2, "0");

    return `${ano}-${mesFormatado}-${diaFormatado}`;
  }

  function pegarDiasDoMes() {
    const primeiroDia = new Date(anoAtual, mesAtual, 1).getDay();
    const quantidadeDias = new Date(anoAtual, mesAtual + 1, 0).getDate();
    const dias = [];

    for (let i = 0; i < primeiroDia; i++) {
      dias.push(null);
    }

    for (let dia = 1; dia <= quantidadeDias; dia++) {
      dias.push(dia);
    }

    return dias;
  }

  function voltarMes() {
    if (mesAtual === 0) {
      setMesAtual(11);
      setAnoAtual(anoAtual - 1);
    } else {
      setMesAtual(mesAtual - 1);
    }
  }

  function avancarMes() {
    if (mesAtual === 11) {
      setMesAtual(0);
      setAnoAtual(anoAtual + 1);
    } else {
      setMesAtual(mesAtual + 1);
    }
  }

  function selecionarDia(dia) {
    const data = formatarData(anoAtual, mesAtual, dia);
    setDataSelecionada(data);
    setHoraSelecionada("");
    setTituloAula("");
    setDescricaoAula("");
    setLimiteAlunos("10");
    setAulaEditandoId(null);
    setErro("");
    setModalAulaAberto(true);
  }

  function iniciarNovaAulaPeloCalendario() {
    const hoje = new Date();
    const mesSelecionado = `${anoAtual}-${String(mesAtual + 1).padStart(2, "0")}`;
    const diaSelecionado = dataSelecionada.startsWith(`${mesSelecionado}-`)
      ? Number(dataSelecionada.slice(-2))
      : hoje.getFullYear() === anoAtual && hoje.getMonth() === mesAtual
        ? hoje.getDate()
        : 1;

    selecionarDia(diaSelecionado);
  }

  function iniciarEdicao(aula, event) {
    event.stopPropagation();
    setDataSelecionada(aula.data);
    setHoraSelecionada(aula.hora);
    setTituloAula(aula.titulo);
    setDescricaoAula(aula.descricao || "");
    setLimiteAlunos(String(aula.limiteAlunos || 10));
    setAulaEditandoId(aula.id);
    setErro("");
    setModalAulaAberto(true);
  }

  function fecharModalAula() {
    setModalAulaAberto(false);
    setAulaEditandoId(null);
    setErro("");
  }

  function abrirDetalhesAula(aula) {
    setAulaDetalhes(aula);
    setErroInscricaoAula("");
  }

  async function alterarInscricaoAula(cancelar = false) {
    if (!aulaDetalhes || !id || !usuarioAtual) {
      return;
    }

    try {
      setInscricaoAulaCarregando(true);
      setErroInscricaoAula("");

      const resposta = await apiFetch(
        `/api/monitores/${id}/aulas/${aulaDetalhes.id}/inscricoes`,
        { method: cancelar ? "DELETE" : "POST" },
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível atualizar a inscrição.");
      }

      const aulaAtualizada = {
        ...aulaDetalhes,
        inscrito: resultado.inscrito,
        alunosInscritos:
          resultado.alunosInscritos ?? aulaDetalhes.alunosInscritos,
      };
      setAulas((atuais) =>
        atuais.map((aula) =>
          aula.id === aulaDetalhes.id ? aulaAtualizada : aula,
        ),
      );
      setAulaDetalhes(aulaAtualizada);
    } catch (error) {
      setErroInscricaoAula(error.message);
    } finally {
      setInscricaoAulaCarregando(false);
    }
  }

  async function criarAula(event) {
    event.preventDefault();

    if (!ehDonoDoPerfil) {
      setErro("Somente o monitor pode gerenciar as aulas do próprio perfil.");
      return;
    }

    if (
      !dataSelecionada ||
      !horaSelecionada ||
      !tituloAula.trim() ||
      !descricaoAula.trim() ||
      !Number.isSafeInteger(Number(limiteAlunos)) ||
      Number(limiteAlunos) < 1
    ) {
      setErro("Preencha os dados da aula e informe um limite positivo de alunos.");
      return;
    }

    try {
      setSalvandoAula(true);
      setErro("");

      const caminho = `/api/monitores/${id}/aulas${
        aulaEditandoId ? `/${aulaEditandoId}` : ""
      }`;
      const resposta = await apiFetch(caminho, {
        method: aulaEditandoId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          data: dataSelecionada,
          hora: horaSelecionada,
          titulo: tituloAula,
          descricao: descricaoAula,
          limiteAlunos: Number(limiteAlunos),
        }),
      });

      if (!resposta.ok) {
        const resultado = await lerRespostaApi(resposta);
        throw new Error(resultado.error || "Não foi possível salvar a aula.");
      }

      const aulasAtualizadas = await lerRespostaApi(resposta);
      setAulas(aulasAtualizadas);
      fecharModalAula();
      setAulaEditandoId(null);
      setHoraSelecionada("");
      setTituloAula("");
      setDescricaoAula("");
      setLimiteAlunos("10");
      setErro("");
    } catch (error) {
      setErro(error.message);
    } finally {
      setSalvandoAula(false);
    }
  }

  function cancelarEdicao() {
    setModalAulaAberto(false);
    setAulaEditandoId(null);
    setHoraSelecionada("");
    setTituloAula("");
    setDescricaoAula("");
    setLimiteAlunos("10");
    setErro("");
  }

  function selecionarArquivoMaterial(event) {
    const arquivo = event.target.files?.[0] || null;

    if (previewArquivoRef.current) {
      URL.revokeObjectURL(previewArquivoRef.current);
      previewArquivoRef.current = null;
    }

    setArquivoMaterial(arquivo);

    if (arquivo && obterTipoArquivo(arquivo).startsWith("image/")) {
      const url = URL.createObjectURL(arquivo);
      previewArquivoRef.current = url;
      setPreviewArquivo(url);
    } else {
      setPreviewArquivo(null);
    }
  }

  function limparArquivoSelecionado() {
    if (previewArquivoRef.current) {
      URL.revokeObjectURL(previewArquivoRef.current);
      previewArquivoRef.current = null;
    }

    setPreviewArquivo(null);
    setArquivoMaterial(null);

    if (arquivoMaterialInputRef.current) {
      arquivoMaterialInputRef.current.value = "";
    }
  }

  function solicitarRemocaoMaterial(material) {
    setErroExclusaoMaterial("");
    setMaterialParaRemover(material);
  }

  function cancelarRemocaoMaterial() {
    if (materialRemovendoId) {
      return;
    }

    setMaterialParaRemover(null);
    setErroExclusaoMaterial("");
  }

  async function excluirAula(aula, event) {
    event.stopPropagation();

    if (!window.confirm("Deseja excluir esta aula?")) {
      return;
    }

    try {
      setAulaExcluindoId(aula.id);
      setErro("");

      const resposta = await apiFetch(
        `/api/monitores/${id}/aulas/${aula.id}`,
        { method: "DELETE" },
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível excluir a aula.");
      }

      setAulas(resultado);

      if (aulaEditandoId === aula.id) {
        cancelarEdicao();
      }
    } catch (error) {
      setErro(error.message);
    } finally {
      setAulaExcluindoId(null);
    }
  }

  async function publicarMaterial(event) {
    event.preventDefault();
    setErroMateriais("");

    if (!tituloMaterial.trim() || (!arquivoMaterial && !descricaoMaterial.trim())) {
      setErroMateriais("Informe um título e uma descrição ou selecione um arquivo.");
      return;
    }

    let materialId;

    try {
      setSalvandoMaterial(true);

      const metadata = {
        titulo: tituloMaterial,
        descricao: descricaoMaterial,
      };

      if (arquivoMaterial) {
        const contentType = obterTipoArquivo(arquivoMaterial);

        if (
          !contentType ||
          arquivoMaterial.size <= 0 ||
          arquivoMaterial.size > 10 * 1024 * 1024
        ) {
          throw new Error("Escolha um formato permitido com até 10 MB.");
        }

        metadata.fileName = arquivoMaterial.name;
        metadata.contentType = contentType;
        metadata.fileSize = arquivoMaterial.size;
      }

      const resposta = await apiFetch(`/api/monitores/${id}/materiais`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(metadata),
      });
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível publicar.");
      }

      const material = resultado.material || resultado;
      materialId = material.id;

      if (arquivoMaterial) {
        const upload = await fetch(resultado.signedUrl, {
          method: "PUT",
          headers: { "Content-Type": obterTipoArquivo(arquivoMaterial) },
          body: arquivoMaterial,
        });

        if (!upload.ok) {
          throw new Error("O envio do arquivo falhou. Tente novamente.");
        }

        const respostaConfirmacao = await apiFetch(
          `/api/monitores/${id}/materiais/${materialId}/confirm`,
          { method: "POST" },
        );
        const materialConfirmado = await lerRespostaApi(respostaConfirmacao);

        if (!respostaConfirmacao.ok) {
          throw new Error(
            materialConfirmado.error || "Não foi possível confirmar o arquivo.",
          );
        }

        setMateriais((atuais) => [materialConfirmado, ...atuais]);
      } else {
        setMateriais((atuais) => [material, ...atuais]);
      }

      setTituloMaterial("");
      setDescricaoMaterial("");
      limparArquivoSelecionado();
      formularioMaterialRef.current?.reset();
    } catch (error) {
      if (materialId) {
        let erroLimpeza;

        try {
          const respostaLimpeza = await apiFetch(
            `/api/monitores/${id}/materiais/${materialId}`,
            { method: "DELETE" },
          );
          const resultadoLimpeza = await lerRespostaApi(respostaLimpeza);

          if (!respostaLimpeza.ok) {
            erroLimpeza =
              resultadoLimpeza.error ||
              "Não foi possível limpar o envio pendente.";
          }
        } catch (erro) {
          erroLimpeza = erro.message;
        }

        if (erroLimpeza) {
          setErroMateriais(
            `${error.message} Também não foi possível remover o arquivo pendente: ${erroLimpeza}`,
          );
          return;
        }
      }

      setErroMateriais(error.message);
    } finally {
      setSalvandoMaterial(false);
    }
  }

  async function removerMaterial() {
    const material = materialParaRemover;

    if (!material) {
      return;
    }

    try {
      setMaterialRemovendoId(material.id);
      setErroExclusaoMaterial("");
      const resposta = await apiFetch(
        `/api/monitores/${id}/materiais/${material.id}`,
        { method: "DELETE" },
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível remover.");
      }

      setMateriais((atuais) =>
        atuais.filter((item) => item.id !== material.id),
      );
      setMaterialParaRemover(null);
    } catch (error) {
      setErroExclusaoMaterial(error.message);
    } finally {
      setMaterialRemovendoId(null);
    }
  }

  async function baixarMaterial(material) {
    const janela = window.open("about:blank", "_blank");

    try {
      const resposta = await apiFetch(
        `/api/monitores/${id}/materiais/${material.id}/download`,
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível abrir o arquivo.");
      }

      if (janela) {
        janela.opener = null;
        janela.location = resultado.url;
      } else {
        window.location.assign(resultado.url);
      }
    } catch (error) {
      if (janela) {
        janela.close();
      }

      setErroMateriais(error.message);
    }
  }

  async function enviarAvaliacao(event) {
    event.preventDefault();
    setErroAvaliacoes("");

    try {
      setSalvandoAvaliacao(true);
      const minhaAvaliacao = avaliacoes.myReview;
      const caminho = `/api/monitores/${id}/avaliacoes${
        minhaAvaliacao ? `/${minhaAvaliacao.id}` : ""
      }`;
      const resposta = await apiFetch(caminho, {
        method: minhaAvaliacao ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nota: Number(notaAvaliacao),
          comentario: comentarioAvaliacao,
        }),
      });
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível salvar a avaliação.");
      }

      setAvaliacoes(resultado);
      setNotaAvaliacao(String(resultado.myReview?.nota || 5));
      setComentarioAvaliacao(resultado.myReview?.comentario || "");
    } catch (error) {
      setErroAvaliacoes(error.message);
    } finally {
      setSalvandoAvaliacao(false);
    }
  }

  async function removerAvaliacao(avaliacao) {
    if (!window.confirm("Deseja remover esta avaliação?")) {
      return;
    }

    try {
      setRemovendoAvaliacaoId(avaliacao.id);
      setErroAvaliacoes("");
      const resposta = await apiFetch(
        `/api/monitores/${id}/avaliacoes/${avaliacao.id}`,
        { method: "DELETE" },
      );
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.error || "Não foi possível remover.");
      }

      setAvaliacoes(resultado);
      setNotaAvaliacao(String(resultado.myReview?.nota || 5));
      setComentarioAvaliacao(resultado.myReview?.comentario || "");
    } catch (error) {
      setErroAvaliacoes(error.message);
    } finally {
      setRemovendoAvaliacaoId(null);
    }
  }

  function buscarAulasDoDia(data) {
    return aulas.filter((aula) => aula.data === data);
  }

  function navegarAbas(event) {
    const indiceAtual = ABAS_PERFIL.findIndex((aba) => aba.id === abaAtiva);
    let proximoIndice;

    if (event.key === "ArrowRight") {
      proximoIndice = (indiceAtual + 1) % ABAS_PERFIL.length;
    } else if (event.key === "ArrowLeft") {
      proximoIndice =
        (indiceAtual - 1 + ABAS_PERFIL.length) % ABAS_PERFIL.length;
    } else if (event.key === "Home") {
      proximoIndice = 0;
    } else if (event.key === "End") {
      proximoIndice = ABAS_PERFIL.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const proximaAba = ABAS_PERFIL[proximoIndice];
    setAbaAtiva(proximaAba.id);
    event.currentTarget
      .querySelector(`#perfil-monitor-tab-${proximaAba.id}`)
      ?.focus();
  }

  const diasDoMes = pegarDiasDoMes();
  const diasComAulasNoMes = Array.from(
    { length: new Date(anoAtual, mesAtual + 1, 0).getDate() },
    (_, indice) => {
      const dia = indice + 1;
      const data = formatarData(anoAtual, mesAtual, dia);

      return { dia, data, aulas: buscarAulasDoDia(data) };
    },
  ).filter((item) => item.aulas.length > 0);
  const mensagemErro = id ? erro : "Selecione um monitor na página inicial.";
  const exibindoCarregamento =
    Boolean(id) && (carregando || idCarregado !== id);
  const ehDonoDoPerfil =
    usuarioAtual?.tipoUsuario?.trim().toLowerCase() === "monitor" &&
    Number(usuarioAtual.id) === Number(monitor?.id);

  return (
    <div className="perfil-monitor-page">
      <Header />

      <main className="perfil-monitor-main">
        {exibindoCarregamento && (
          <div className="perfil-monitor-feedback">Carregando monitor...</div>
        )}

        {!exibindoCarregamento && mensagemErro && !monitor && (
          <div className="perfil-monitor-feedback perfil-monitor-feedback-error">
            <p>{mensagemErro}</p>
            <button type="button" onClick={() => navigate("/")}>
              Voltar para monitores
            </button>
          </div>
        )}

        {!exibindoCarregamento && monitor && (
          <>
            <section className="perfil-monitor-card">
              <FotoPerfil
                foto={monitor.fotoPerfil}
                nome={monitor.nome}
                className="perfil-monitor-avatar"
              />

              <div className="perfil-monitor-info">
                <h2>{monitor.nome}</h2>

                <p>{monitor.descricao}</p>

                <div className="perfil-monitor-details">
                  <div className="perfil-monitor-rating">
                    <span>Nota:</span>
                    {avaliacoes.count
                      ? (
                        <>
                          <RatingStars
                            value={avaliacoes.average}
                            label="Nota média do monitor"
                          />
                          <span>{avaliacoes.average.toFixed(2)} / 5</span>
                        </>
                      )
                      : <span>Sem avaliações</span>}
                  </div>
                  <span>Matéria: {monitor.materia}</span>
                </div>
              </div>
            </section>

            {!usuarioAtual && (
              <section className="perfil-monitor-feedback">
                <p>Entre na sua conta para ver as aulas marcadas e acessar a sala.</p>
                <button
                  type="button"
                  onClick={() =>
                    navigate("/login", {
                      state: { origem: location.pathname },
                    })
                  }
                >
                  Entrar
                </button>
              </section>
            )}

            {usuarioAtual && (
              <div
                className="perfil-monitor-tabs"
                role="tablist"
                aria-label="Seções do perfil do monitor"
                onKeyDown={navegarAbas}
              >
                {ABAS_PERFIL.map((aba) => (
                  <button
                    className="perfil-monitor-tab"
                    id={`perfil-monitor-tab-${aba.id}`}
                    key={aba.id}
                    type="button"
                    role="tab"
                    aria-selected={abaAtiva === aba.id}
                    aria-controls={`perfil-monitor-panel-${aba.id}`}
                    tabIndex={abaAtiva === aba.id ? 0 : -1}
                    onClick={() => setAbaAtiva(aba.id)}
                  >
                    {aba.rotulo}
                  </button>
                ))}
              </div>
            )}

            {usuarioAtual && (
              <section
                className="perfil-monitor-agendamento perfil-monitor-tabpanel"
                id="perfil-monitor-panel-calendario"
                role="tabpanel"
                aria-labelledby="perfil-monitor-tab-calendario"
                tabIndex={0}
                hidden={abaAtiva !== "calendario"}
              >
                <div className="perfil-monitor-calendar-card">
                  <div className="perfil-monitor-calendar-header">
                    <button type="button" onClick={voltarMes}>
                      <span aria-hidden="true">&lt;</span>
                      <span className="perfil-monitor-sr-only">Mês anterior</span>
                    </button>

                    <h2>
                      {meses[mesAtual]} {anoAtual}
                    </h2>

                    <button type="button" onClick={avancarMes}>
                      <span aria-hidden="true">&gt;</span>
                      <span className="perfil-monitor-sr-only">Próximo mês</span>
                    </button>
                    {ehDonoDoPerfil && (
                      <button
                        type="button"
                        className="perfil-monitor-calendar-mobile-create"
                        onClick={iniciarNovaAulaPeloCalendario}
                      >
                        + Aula
                      </button>
                    )}
                  </div>

                  <div className="perfil-monitor-weekdays">
                    {diasSemana.map((dia) => (
                      <span key={dia}>{dia}</span>
                    ))}
                  </div>

                  <div className="perfil-monitor-calendar-grid">
                    {diasDoMes.map((dia, index) => {
                      if (dia === null) {
                        return (
                          <div
                            className="perfil-monitor-empty-day"
                            key={`vazio-${index}`}
                          ></div>
                        );
                      }

                      const dataDoDia = formatarData(anoAtual, mesAtual, dia);
                      const aulasDoDia = buscarAulasDoDia(dataDoDia);
                      const selecionado = dataSelecionada === dataDoDia;
                      const classeDia = [
                        "perfil-monitor-day",
                        ...(ehDonoDoPerfil
                          ? ["perfil-monitor-day-editable"]
                          : []),
                        ...(selecionado && ehDonoDoPerfil
                          ? ["perfil-monitor-day-selected"]
                          : []),
                      ].join(" ");

                      return (
                        <div
                          key={dataDoDia}
                          className={classeDia}
                          onClick={
                            ehDonoDoPerfil
                              ? () => selecionarDia(dia)
                              : undefined
                          }
                        >
                          <strong>{dia}</strong>

                          {aulasDoDia.map((aula) => (
                            <div className="perfil-monitor-aula" key={aula.id}>
                              <button
                                type="button"
                                className="perfil-monitor-aula-resumo"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  abrirDetalhesAula(aula);
                                }}
                              >
                                <span>{aula.hora}</span>
                                <small>{aula.titulo}</small>
                                <span className="perfil-monitor-aula-abrir">
                                  Ver detalhes
                                </span>
                              </button>

                              {ehDonoDoPerfil && (
                                <div className="perfil-monitor-aula-acoes">
                                  <button
                                    type="button"
                                    onClick={(event) =>
                                      iniciarEdicao(aula, event)
                                    }
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={aulaExcluindoId === aula.id}
                                    onClick={(event) =>
                                      excluirAula(aula, event)
                                    }
                                  >
                                    {aulaExcluindoId === aula.id
                                      ? "Excluindo..."
                                      : "Excluir"}
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>

                  <div
                    className="perfil-monitor-calendar-agenda"
                    role="list"
                    aria-label={`Aulas de ${meses[mesAtual]} de ${anoAtual}`}
                  >
                    {diasComAulasNoMes.length === 0 ? (
                      <div className="perfil-monitor-calendar-agenda-empty">
                        <p>Nenhuma aula agendada para este mês.</p>
                        {ehDonoDoPerfil && (
                          <button
                            type="button"
                            onClick={iniciarNovaAulaPeloCalendario}
                          >
                            Agendar uma aula
                          </button>
                        )}
                      </div>
                    ) : (
                      diasComAulasNoMes.map(({ dia, data, aulas: aulasDoDia }) => (
                        <section
                          className="perfil-monitor-calendar-agenda-day"
                          role="listitem"
                          key={data}
                        >
                          <div className="perfil-monitor-calendar-agenda-date">
                            <time dateTime={data}>
                              {new Date(anoAtual, mesAtual, dia).toLocaleDateString(
                                "pt-BR",
                                { weekday: "short", day: "numeric", month: "short" },
                              )}
                            </time>
                            {ehDonoDoPerfil && (
                              <button
                                type="button"
                                aria-label={`Agendar aula para ${new Date(anoAtual, mesAtual, dia).toLocaleDateString("pt-BR")}`}
                                onClick={() => selecionarDia(dia)}
                              >
                                +
                              </button>
                            )}
                          </div>

                          <div className="perfil-monitor-calendar-agenda-events">
                            {aulasDoDia.map((aula) => (
                              <article
                                className="perfil-monitor-calendar-agenda-event"
                                key={aula.id}
                              >
                                <button
                                  type="button"
                                  className="perfil-monitor-calendar-agenda-summary"
                                  onClick={() => abrirDetalhesAula(aula)}
                                >
                                  <time dateTime={`${aula.data}T${aula.hora}`}>
                                    {aula.hora}
                                  </time>
                                  <span>{aula.titulo}</span>
                                  <small>Ver detalhes</small>
                                </button>

                                {ehDonoDoPerfil && (
                                  <div className="perfil-monitor-calendar-agenda-actions">
                                    <button
                                      type="button"
                                      onClick={(event) => iniciarEdicao(aula, event)}
                                    >
                                      Editar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={aulaExcluindoId === aula.id}
                                      onClick={(event) =>
                                        excluirAula(aula, event)
                                      }
                                    >
                                      {aulaExcluindoId === aula.id
                                        ? "Excluindo..."
                                        : "Excluir"}
                                    </button>
                                  </div>
                                )}
                              </article>
                            ))}
                          </div>
                        </section>
                      ))
                    )}
                  </div>
                </div>
              </section>
            )}

            {usuarioAtual && (
              <section
                className="perfil-monitor-comunidade perfil-monitor-tabpanel"
                id="perfil-monitor-panel-mural"
                role="tabpanel"
                aria-labelledby="perfil-monitor-tab-mural"
                tabIndex={0}
                hidden={abaAtiva !== "mural"}
              >
                <div className="perfil-monitor-conteudo-card">
                  <div className="perfil-monitor-conteudo-heading">
                    <div>
                      <h2>Materiais e avisos</h2>
                      <p>
                        Arquivos e comunicados publicados pelo monitor.
                      </p>
                    </div>
                  </div>

                  {ehDonoDoPerfil && (
                    <form
                      ref={formularioMaterialRef}
                      className="perfil-monitor-material-form"
                      onSubmit={publicarMaterial}
                    >
                      <div className="perfil-monitor-modal-campo">
                        <label htmlFor="titulo-material">Título</label>
                        <input
                          id="titulo-material"
                          type="text"
                          value={tituloMaterial}
                          onChange={(event) =>
                            setTituloMaterial(event.target.value)
                          }
                          maxLength={200}
                          required
                        />
                      </div>

                      <div className="perfil-monitor-modal-campo">
                        <label htmlFor="descricao-material">
                          Descrição ou aviso
                        </label>
                        <textarea
                          id="descricao-material"
                          value={descricaoMaterial}
                          onChange={(event) =>
                            setDescricaoMaterial(event.target.value)
                          }
                          maxLength={2000}
                          rows={3}
                        />
                      </div>

                      <div className="perfil-monitor-modal-campo">
                        <label htmlFor="arquivo-material">
                          Arquivo (opcional, máximo de 10 MB)
                        </label>
                        <input
                          id="arquivo-material"
                          ref={arquivoMaterialInputRef}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.txt,.rtf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp"
                          onChange={selecionarArquivoMaterial}
                        />
                        {arquivoMaterial && (
                          <div className="perfil-monitor-arquivo-selecionado">
                            {obterTipoArquivo(arquivoMaterial).startsWith(
                              "image/",
                            ) && previewArquivo ? (
                              <img
                                className="perfil-monitor-arquivo-miniatura"
                                src={previewArquivo}
                                alt={`Prévia de ${arquivoMaterial.name}`}
                              />
                            ) : (
                              <IconeArquivoMural
                                contentType={obterTipoArquivo(arquivoMaterial)}
                              />
                            )}
                            <span title={arquivoMaterial.name}>
                              {arquivoMaterial.name}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remover arquivo ${arquivoMaterial.name}`}
                              title="Remover arquivo"
                              onClick={limparArquivoSelecionado}
                            >
                              ×
                            </button>
                          </div>
                        )}
                        <small>
                          PDF, imagens, texto e documentos do Office/OpenDocument.
                        </small>
                      </div>

                      {erroMateriais && (
                        <p className="perfil-monitor-inline-error" role="alert">
                          {erroMateriais}
                        </p>
                      )}

                      <button
                        type="submit"
                        className="perfil-monitor-create-button"
                        disabled={salvandoMaterial}
                      >
                        {salvandoMaterial
                          ? "Publicando..."
                          : arquivoMaterial
                            ? "Publicar material"
                            : "Publicar aviso"}
                      </button>
                    </form>
                  )}

                  {!ehDonoDoPerfil && erroMateriais && (
                    <p className="perfil-monitor-inline-error" role="alert">
                      {erroMateriais}
                    </p>
                  )}

                  {materiais.length === 0 && !erroMateriais && (
                    <p className="perfil-monitor-conteudo-vazio">
                      Nenhum material ou aviso publicado ainda.
                    </p>
                  )}

                  {materiais.length > 0 && (
                    <ul className="perfil-monitor-materiais-lista">
                      {materiais.map((material) => {
                        const preview = previewsMateriais[material.id];

                        return (
                          <li
                            className="perfil-monitor-material-item"
                            key={material.id}
                          >
                            <div className="perfil-monitor-material-conteudo">
                              <h3>{material.titulo}</h3>
                              {material.descricao && (
                                <p>{material.descricao}</p>
                              )}
                              {material.nomeArquivo && (
                                <div className="perfil-monitor-material-arquivo">
                                  {ehImagemMaterial(material) ? (
                                    preview?.url ? (
                                      <img
                                        className="perfil-monitor-material-miniatura"
                                        src={preview.url}
                                        alt={`Prévia de ${material.nomeArquivo}`}
                                        loading="lazy"
                                        onError={() =>
                                          setPreviewsMateriais((atuais) => ({
                                            ...atuais,
                                            [material.id]: {
                                              error:
                                                "O navegador não conseguiu carregar esta prévia.",
                                            },
                                          }))
                                        }
                                      />
                                    ) : (
                                      <div className="perfil-monitor-preview-pendente">
                                        <IconeArquivoMural
                                          contentType={material.contentType}
                                        />
                                        <small
                                          role={preview?.error ? "alert" : "status"}
                                        >
                                          {preview?.error ||
                                            "Carregando prévia..."}
                                        </small>
                                      </div>
                                    )
                                  ) : (
                                    <IconeArquivoMural
                                      contentType={material.contentType}
                                    />
                                  )}
                                  <div className="perfil-monitor-material-arquivo-info">
                                    <small>
                                      {material.nomeArquivo}
                                      {material.tamanhoBytes
                                        ? ` · ${formatarTamanhoArquivo(material.tamanhoBytes)}`
                                        : ""}
                                    </small>
                                  </div>
                                </div>
                              )}
                              <time dateTime={material.criadoEm}>
                                {new Date(material.criadoEm).toLocaleDateString(
                                  "pt-BR",
                                )}
                              </time>
                            </div>
                            <div className="perfil-monitor-material-acoes">
                              {material.nomeArquivo && (
                                <button
                                  type="button"
                                  onClick={() => baixarMaterial(material)}
                                >
                                  Abrir arquivo
                                </button>
                              )}
                              {ehDonoDoPerfil && (
                                <button
                                  type="button"
                                  disabled={materialRemovendoId === material.id}
                                  onClick={() =>
                                    solicitarRemocaoMaterial(material)
                                  }
                                >
                                  Remover
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            )}

            {usuarioAtual && (
              <section
                className="perfil-monitor-comunidade perfil-monitor-tabpanel"
                id="perfil-monitor-panel-avaliacoes"
                role="tabpanel"
                aria-labelledby="perfil-monitor-tab-avaliacoes"
                tabIndex={0}
                hidden={abaAtiva !== "avaliacoes"}
              >
                <div className="perfil-monitor-conteudo-card">
                  <div className="perfil-monitor-conteudo-heading">
                    <div>
                      <h2>Avaliações e comentários</h2>
                      <div className="perfil-monitor-media-avaliacoes">
                        <span>Nota média:</span>
                        {avaliacoes.count ? (
                          <>
                            <RatingStars
                              value={avaliacoes.average}
                              label="Nota média das avaliações"
                            />
                            <span>
                              {avaliacoes.average.toFixed(2)} / 5 (
                              {avaliacoes.count})
                            </span>
                          </>
                        ) : (
                          <span>Sem avaliações</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <form
                    className="perfil-monitor-avaliacao-form"
                    onSubmit={enviarAvaliacao}
                  >
                    <div className="perfil-monitor-modal-campo">
                      <span className="perfil-monitor-rating-label">Sua nota</span>
                      <RatingStars
                        value={notaAvaliacao}
                        onChange={setNotaAvaliacao}
                        label="Sua nota, de 1 a 5 estrelas"
                        disabled={salvandoAvaliacao}
                        className="perfil-monitor-avaliacao-estrelas"
                      />
                    </div>
                    <div className="perfil-monitor-modal-campo">
                      <label htmlFor="comentario-avaliacao">
                        Comentário (opcional)
                      </label>
                      <textarea
                        id="comentario-avaliacao"
                        value={comentarioAvaliacao}
                        onChange={(event) =>
                          setComentarioAvaliacao(event.target.value)
                        }
                        maxLength={2000}
                        rows={3}
                      />
                    </div>

                    {erroAvaliacoes && (
                      <p className="perfil-monitor-inline-error" role="alert">
                        {erroAvaliacoes}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="perfil-monitor-create-button"
                      disabled={salvandoAvaliacao}
                    >
                      {salvandoAvaliacao
                        ? "Salvando..."
                        : avaliacoes.myReview
                          ? "Atualizar minha avaliação"
                          : "Enviar avaliação"}
                    </button>
                  </form>

                  {avaliacoes.reviews.length === 0 && !erroAvaliacoes && (
                    <p className="perfil-monitor-conteudo-vazio">
                      Ainda não há comentários para este perfil.
                    </p>
                  )}

                  {avaliacoes.reviews.length > 0 && (
                    <ul className="perfil-monitor-avaliacoes-lista">
                      {avaliacoes.reviews.map((avaliacao) => (
                        <li
                          className="perfil-monitor-avaliacao-item"
                          key={avaliacao.id}
                        >
                          <div className="perfil-monitor-avaliacao-heading">
                            <strong>{avaliacao.autor}</strong>
                            <div className="perfil-monitor-review-rating">
                              <RatingStars
                                value={avaliacao.nota}
                                label={`Nota de ${avaliacao.autor}`}
                              />
                              <span>{avaliacao.nota} / 5</span>
                            </div>
                          </div>
                          <time dateTime={avaliacao.criadoEm}>
                            {new Date(avaliacao.criadoEm).toLocaleDateString(
                              "pt-BR",
                            )}
                          </time>
                          <p>
                            {avaliacao.comentario || "Avaliação sem comentário."}
                          </p>
                          {(avaliacao.minha || ehDonoDoPerfil) && (
                            <div className="perfil-monitor-avaliacao-acoes">
                              <button
                                type="button"
                                disabled={
                                  removendoAvaliacaoId === avaliacao.id
                                }
                                onClick={() => removerAvaliacao(avaliacao)}
                              >
                                {removendoAvaliacaoId === avaliacao.id
                                  ? "Removendo..."
                                  : "Remover"}
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            )}

            {mensagemErro && !modalAulaAberto && !aulaDetalhes && (
              <div
                className="perfil-monitor-feedback perfil-monitor-feedback-error"
                role="alert"
              >
                {mensagemErro}
              </div>
            )}
          </>
        )}

        {modalAulaAberto && ehDonoDoPerfil && (
          <div
            className="perfil-monitor-modal-overlay"
            onClick={fecharModalAula}
          >
            <section
              className="perfil-monitor-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="perfil-monitor-modal-titulo"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="perfil-monitor-modal-header">
                <h2 id="perfil-monitor-modal-titulo">
                  {aulaEditandoId ? "Editar aula" : "Nova aula"}
                </h2>
                <button
                  type="button"
                  className="perfil-monitor-modal-fechar"
                  aria-label="Fechar"
                  onClick={fecharModalAula}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={criarAula}>
                <div className="perfil-monitor-modal-campo">
                  <label htmlFor="data-aula">Data</label>
                  <input
                    id="data-aula"
                    type="date"
                    value={dataSelecionada}
                    onChange={(event) => setDataSelecionada(event.target.value)}
                    required
                  />
                </div>

                <div className="perfil-monitor-modal-campo">
                  <label htmlFor="hora-aula">Horário</label>
                  <input
                    id="hora-aula"
                    type="time"
                    value={horaSelecionada}
                    onChange={(event) => setHoraSelecionada(event.target.value)}
                    required
                  />
                </div>

                <div className="perfil-monitor-modal-campo">
                  <label htmlFor="titulo-aula">Nome da aula</label>
                  <input
                    id="titulo-aula"
                    type="text"
                    value={tituloAula}
                    onChange={(event) => setTituloAula(event.target.value)}
                    maxLength={200}
                    required
                  />
                </div>

                <div className="perfil-monitor-modal-campo">
                  <label htmlFor="descricao-aula">Descrição</label>
                  <textarea
                    id="descricao-aula"
                    value={descricaoAula}
                    onChange={(event) => setDescricaoAula(event.target.value)}
                    maxLength={2000}
                    rows={5}
                    required
                  />
                </div>

                <div className="perfil-monitor-modal-campo">
                  <label htmlFor="limite-alunos-aula">
                    Limite de alunos inscritos
                  </label>
                  <input
                    id="limite-alunos-aula"
                    type="number"
                    min="1"
                    max="2147483647"
                    step="1"
                    value={limiteAlunos}
                    onChange={(event) => setLimiteAlunos(event.target.value)}
                    required
                  />
                </div>

                {modalAulaAberto && erro && (
                  <p className="perfil-monitor-modal-erro" role="alert">
                    {erro}
                  </p>
                )}

                <div className="perfil-monitor-modal-acoes">
                  <button
                    type="button"
                    className="perfil-monitor-modal-cancelar"
                    onClick={cancelarEdicao}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="perfil-monitor-create-button"
                    disabled={salvandoAula}
                  >
                    {salvandoAula
                      ? "Salvando..."
                      : aulaEditandoId
                        ? "Salvar alterações"
                        : "Criar aula"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {aulaDetalhes && (
          <div
            className="perfil-monitor-modal-overlay"
            onClick={() => setAulaDetalhes(null)}
          >
            <section
              className="perfil-monitor-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="perfil-monitor-detalhes-titulo"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="perfil-monitor-modal-header">
                <h2 id="perfil-monitor-detalhes-titulo">
                  {aulaDetalhes.titulo}
                </h2>
                <button
                  type="button"
                  className="perfil-monitor-modal-fechar"
                  aria-label="Fechar"
                  onClick={() => setAulaDetalhes(null)}
                >
                  &times;
                </button>
              </div>

              <p className="perfil-monitor-detalhes-data">
                {aulaDetalhes.data} as {aulaDetalhes.hora}
              </p>
              <p className="perfil-monitor-detalhes-descricao">
                {aulaDetalhes.descricao || "Descrição ainda não informada."}
              </p>

              <p className="perfil-monitor-detalhes-vagas">
                {aulaDetalhes.alunosInscritos || 0} inscrito(s)
                {aulaDetalhes.limiteAlunos
                  ? ` de ${aulaDetalhes.limiteAlunos} vagas`
                  : ""}
              </p>

              {erroInscricaoAula && (
                <p className="perfil-monitor-modal-erro" role="alert">
                  {erroInscricaoAula}
                </p>
              )}

              {(ehDonoDoPerfil ||
                (usuarioAtual?.tipoUsuario?.trim().toLowerCase() === "aluno" &&
                  aulaDetalhes.inscrito)) && (
                <button
                  type="button"
                  className="perfil-monitor-video-button"
                  onClick={() => navigate(`/aulas/${aulaDetalhes.id}`)}
                >
                  Entrar na videoaula
                </button>
              )}

              {usuarioAtual?.tipoUsuario?.trim().toLowerCase() === "aluno" && (
                <button
                  type="button"
                  className="perfil-monitor-video-button"
                  disabled={
                    inscricaoAulaCarregando ||
                    (!aulaDetalhes.inscrito &&
                      aulaDetalhes.limiteAlunos !== null &&
                      aulaDetalhes.alunosInscritos >= aulaDetalhes.limiteAlunos)
                  }
                  onClick={() => alterarInscricaoAula(aulaDetalhes.inscrito)}
                >
                  {inscricaoAulaCarregando
                    ? "Atualizando inscrição..."
                    : aulaDetalhes.inscrito
                      ? "Cancelar inscrição"
                      : "Reservar vaga"}
                </button>
              )}
            </section>
          </div>
        )}

        {materialParaRemover && (
          <div className="perfil-monitor-modal-overlay">
            <section
              className="perfil-monitor-modal perfil-monitor-modal-confirmacao"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="perfil-monitor-excluir-titulo"
              aria-describedby="perfil-monitor-excluir-descricao"
            >
              <div className="perfil-monitor-modal-header">
                <h2 id="perfil-monitor-excluir-titulo">
                  Excluir publicação?
                </h2>
              </div>
              <p
                className="perfil-monitor-excluir-descricao"
                id="perfil-monitor-excluir-descricao"
              >
                A publicação “{materialParaRemover.titulo}”
                {materialParaRemover.nomeArquivo
                  ? ` e o arquivo ${materialParaRemover.nomeArquivo}`
                  : ""}
                serão removidos permanentemente.
              </p>
              {erroExclusaoMaterial && (
                <p className="perfil-monitor-modal-erro" role="alert">
                  {erroExclusaoMaterial}
                </p>
              )}
              <div className="perfil-monitor-modal-acoes">
                <button
                  type="button"
                  className="perfil-monitor-modal-cancelar"
                  disabled={Boolean(materialRemovendoId)}
                  onClick={cancelarRemocaoMaterial}
                  autoFocus
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="perfil-monitor-modal-confirmar-exclusao"
                  disabled={Boolean(materialRemovendoId)}
                  onClick={removerMaterial}
                >
                  {materialRemovendoId ? "Excluindo..." : "Excluir"}
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default PerfilMonitor;
