function obterNota(avaliacao) {
  if (
    avaliacao === null ||
    avaliacao === undefined ||
    (typeof avaliacao === "string" && !avaliacao.trim())
  ) {
    return null;
  }

  const nota = Number(avaliacao);
  return Number.isFinite(nota) ? nota : null;
}

export function ordenarMonitoresPorAvaliacao(monitores) {
  return [...monitores].sort((a, b) => {
    const notaA = obterNota(a.avaliacao);
    const notaB = obterNota(b.avaliacao);

    if (notaA === null && notaB !== null) {
      return 1;
    }

    if (notaA !== null && notaB === null) {
      return -1;
    }

    if (notaA !== null && notaB !== null && notaA !== notaB) {
      return notaB - notaA;
    }

    return (
      String(a.nome).localeCompare(String(b.nome), "pt-BR") ||
      Number(a.id) - Number(b.id)
    );
  });
}
