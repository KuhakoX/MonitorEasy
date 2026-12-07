export function validarSelecaoMaterias(idsSelecionados, materiasCatalogo) {
  const materiasPorId = new Map(
    materiasCatalogo.map((materia) => [Number(materia.id), materia]),
  );

  return idsSelecionados.every((id) => {
    const materia = materiasPorId.get(id);
    return materia && (materia.ativa || materia.associada);
  });
}
