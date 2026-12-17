import assert from "node:assert/strict";
import test from "node:test";
import { podeEntrarNaVideoaula } from "./videoClassAccess.js";

test("allows any authenticated account to enter a class", () => {
  const accounts = [
    {
      usuarioId: 7,
      tipoUsuario: "monitor",
      monitorId: 7,
      inscrito: false,
    },
    {
      usuarioId: 12,
      tipoUsuario: "aluno",
      monitorId: 7,
      inscrito: false,
    },
    {
      usuarioId: 13,
      tipoUsuario: "aluno",
      monitorId: 7,
      inscrito: true,
    },
    {
      usuarioId: 14,
      tipoUsuario: "aluno",
      administrador: true,
      monitorId: 7,
      inscrito: false,
    },
    {
      usuarioId: 99,
      tipoUsuario: "monitor",
      monitorId: 7,
      inscrito: false,
    },
  ];

  for (const account of accounts) {
    assert.equal(podeEntrarNaVideoaula(account), true);
  }
});

test("rejects a missing or invalid authenticated user id", () => {
  assert.equal(podeEntrarNaVideoaula({ usuarioId: null }), false);
  assert.equal(podeEntrarNaVideoaula({ usuarioId: 0 }), false);
  assert.equal(podeEntrarNaVideoaula({ usuarioId: 1.5 }), false);
  assert.equal(podeEntrarNaVideoaula({}), false);
});
