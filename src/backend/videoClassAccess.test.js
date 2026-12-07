import assert from "node:assert/strict";
import test from "node:test";
import { podeEntrarNaVideoaula } from "./videoClassAccess.js";

test("allows the monitor responsible for the lesson", () => {
  assert.equal(
    podeEntrarNaVideoaula({
      usuarioId: 7,
      tipoUsuario: "monitor",
      monitorId: 7,
      inscrito: false,
    }),
    true,
  );
});

test("allows enrolled students but rejects non-enrolled users", () => {
  assert.equal(
    podeEntrarNaVideoaula({
      usuarioId: 12,
      tipoUsuario: "aluno",
      monitorId: 7,
      inscrito: true,
    }),
    true,
  );
  assert.equal(
    podeEntrarNaVideoaula({
      usuarioId: 13,
      tipoUsuario: "aluno",
      monitorId: 7,
      inscrito: false,
    }),
    false,
  );
  assert.equal(
    podeEntrarNaVideoaula({
      usuarioId: 99,
      tipoUsuario: "administrador",
      monitorId: 7,
      inscrito: true,
    }),
    false,
  );
});
