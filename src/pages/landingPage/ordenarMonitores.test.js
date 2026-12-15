import assert from "node:assert/strict";
import test from "node:test";
import { ordenarMonitoresPorAvaliacao } from "./ordenarMonitores.js";

test("sorts rated monitors by descending average and breaks ties by name", () => {
  const monitores = [
    { id: 1, nome: "Bruna", avaliacao: "4.5" },
    { id: 2, nome: "Ana", avaliacao: "4.5" },
    { id: 3, nome: "Caio", avaliacao: "4.8" },
  ];

  assert.deepEqual(
    ordenarMonitoresPorAvaliacao(monitores).map((monitor) => monitor.id),
    [3, 2, 1],
  );
  assert.deepEqual(
    monitores.map((monitor) => monitor.id),
    [1, 2, 3],
  );
});

test("places monitors without a rating after rated monitors", () => {
  const monitores = [
    { id: 1, nome: "Bruna", avaliacao: "Sem nota" },
    { id: 2, nome: "Caio", avaliacao: "3.2" },
    { id: 3, nome: "Ana", avaliacao: null },
    { id: 4, nome: "Davi", avaliacao: "4.1" },
  ];

  assert.deepEqual(
    ordenarMonitoresPorAvaliacao(monitores).map((monitor) => monitor.id),
    [4, 2, 3, 1],
  );
});
