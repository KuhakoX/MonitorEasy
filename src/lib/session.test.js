import assert from "node:assert/strict";
import test from "node:test";
import { invalidarUsuarioLocalSeSessaoExpirada } from "./session.js";

test("clears stale local user state after an unauthorized session response", () => {
  const removidos = [];
  const armazenamento = {
    getItem: () => JSON.stringify({ id: 2 }),
    removeItem: (chave) => removidos.push(chave),
  };

  assert.equal(invalidarUsuarioLocalSeSessaoExpirada(401, armazenamento), true);
  assert.deepEqual(removidos, ["usuarioLogado"]);
});

test("preserves local user state for non-401 responses", () => {
  let removido = false;
  const armazenamento = {
    getItem: () => JSON.stringify({ id: 2 }),
    removeItem: () => {
      removido = true;
    },
  };

  assert.equal(invalidarUsuarioLocalSeSessaoExpirada(200, armazenamento), false);
  assert.equal(removido, false);
});

test("does not create a local session for an anonymous 401 response", () => {
  const armazenamento = {
    getItem: () => null,
    removeItem: () => {
      assert.fail("No stale user should be removed");
    },
  };

  assert.equal(invalidarUsuarioLocalSeSessaoExpirada(401, armazenamento), false);
});
