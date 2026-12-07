import assert from "node:assert/strict";
import test from "node:test";
import { validarSelecaoMaterias } from "./materiasValidation.js";

test("accepts active catalog subjects and preserves existing inactive assignments", () => {
  assert.equal(
    validarSelecaoMaterias([1, 2], [
      { id: 1, ativa: true, associada: false },
      { id: 2, ativa: false, associada: true },
    ]),
    true,
  );
});

test("rejects unknown subjects and inactive subjects not already assigned", () => {
  const catalogo = [{ id: 1, ativa: true, associada: false }];

  assert.equal(validarSelecaoMaterias([2], catalogo), false);
  assert.equal(
    validarSelecaoMaterias([1, 3], [
      ...catalogo,
      { id: 3, ativa: false, associada: false },
    ]),
    false,
  );
});
