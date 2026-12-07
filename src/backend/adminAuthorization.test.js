import assert from "node:assert/strict";
import test from "node:test";
import { exigirAdministrador } from "./adminAuthorization.js";

function criarResposta() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("denies requests without the administrator flag", () => {
  const res = criarResposta();
  let continuou = false;

  exigirAdministrador({ usuario: { tipoUsuario: "monitor" } }, res, () => {
    continuou = true;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(continuou, false);
});

test("allows authenticated administrators", () => {
  const res = criarResposta();
  let continuou = false;

  exigirAdministrador({ usuario: { administrador: true } }, res, () => {
    continuou = true;
  });

  assert.equal(continuou, true);
  assert.equal(res.statusCode, null);
});
