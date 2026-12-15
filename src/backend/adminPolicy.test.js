import assert from "node:assert/strict";
import test from "node:test";
import {
  validarExclusaoUsuario,
  validarSuspensaoUsuario,
} from "./adminPolicy.js";

test("prevents self-suspension and suspension of the last active administrator", () => {
  assert.equal(
    validarSuspensaoUsuario({
      idUsuario: 4,
      idAdministrador: 4,
      administrador: true,
      suspenso: false,
      suspender: true,
      administradoresAtivos: 2,
    }),
    "propria-conta",
  );
  assert.equal(
    validarSuspensaoUsuario({
      idUsuario: 8,
      idAdministrador: 4,
      administrador: true,
      suspenso: false,
      suspender: true,
      administradoresAtivos: 1,
    }),
    "ultimo-administrador",
  );
});

test("allows restoring accounts and suspending another admin when one remains", () => {
  assert.equal(
    validarSuspensaoUsuario({
      idUsuario: 8,
      idAdministrador: 4,
      administrador: true,
      suspenso: false,
      suspender: true,
      administradoresAtivos: 2,
    }),
    null,
  );
  assert.equal(
    validarSuspensaoUsuario({
      idUsuario: 8,
      idAdministrador: 4,
      administrador: true,
      suspenso: true,
      suspender: false,
      administradoresAtivos: 1,
    }),
    null,
  );
});

test("prevents deleting yourself or the last active administrator", () => {
  assert.equal(
    validarExclusaoUsuario({
      idUsuario: 4,
      idAdministrador: 4,
      administrador: true,
      suspenso: false,
      administradoresAtivos: 2,
    }),
    "propria-conta",
  );
  assert.equal(
    validarExclusaoUsuario({
      idUsuario: 8,
      idAdministrador: 4,
      administrador: true,
      suspenso: false,
      administradoresAtivos: 1,
    }),
    "ultimo-administrador",
  );
});

test("allows deleting a suspended admin or another account when an admin remains", () => {
  assert.equal(
    validarExclusaoUsuario({
      idUsuario: 8,
      idAdministrador: 4,
      administrador: true,
      suspenso: true,
      administradoresAtivos: 1,
    }),
    null,
  );
  assert.equal(
    validarExclusaoUsuario({
      idUsuario: 8,
      idAdministrador: 4,
      administrador: false,
      suspenso: false,
      administradoresAtivos: 2,
    }),
    null,
  );
});
