import assert from "node:assert/strict";
import test from "node:test";
import { validarNovoUsuarioAdministrativo } from "./adminUserValidation.js";

test("normalizes names and account types for a valid student or monitor", () => {
  assert.deepEqual(
    validarNovoUsuarioAdministrativo({
      nome: "  Ana Silva ",
      email: " ana@example.com ",
      senha: "senha123",
      tipoUsuario: " Monitor ",
    }),
    {
      dados: {
        nome: "Ana Silva",
        email: "ana@example.com",
        senha: "senha123",
        tipoUsuario: "monitor",
      },
    },
  );
});

test("rejects incomplete or malformed account details", () => {
  assert.match(
    validarNovoUsuarioAdministrativo(null).erro,
    /dados da conta/,
  );
  assert.match(
    validarNovoUsuarioAdministrativo({
      nome: "Ana",
      email: "ana@example.com",
      senha: "",
      tipoUsuario: "aluno",
    }).erro,
    /todos os campos/,
  );
  assert.match(
    validarNovoUsuarioAdministrativo({
      nome: "Ana",
      email: "email-invalido",
      senha: "senha123",
      tipoUsuario: "aluno",
    }).erro,
    /endereço de e-mail/,
  );
});

test("enforces account name, bcrypt password byte, and role limits", () => {
  assert.match(
    validarNovoUsuarioAdministrativo({
      nome: "a".repeat(101),
      email: "ana@example.com",
      senha: "senha123",
      tipoUsuario: "aluno",
    }).erro,
    /100 caracteres/,
  );
  assert.match(
    validarNovoUsuarioAdministrativo({
      nome: "Ana",
      email: "ana@example.com",
      senha: "a".repeat(73),
      tipoUsuario: "aluno",
    }).erro,
    /72 bytes/,
  );
  assert.match(
    validarNovoUsuarioAdministrativo({
      nome: "Ana",
      email: "ana@example.com",
      senha: "senha123",
      tipoUsuario: "administrador",
    }).erro,
    /tipo de conta/,
  );
});

test("rejects multibyte passwords that exceed bcrypt's byte limit", () => {
  const resultado = validarNovoUsuarioAdministrativo({
    nome: "Ana",
    email: "ana@example.com",
    senha: "á".repeat(37),
    tipoUsuario: "aluno",
  });

  assert.match(resultado.erro, /72 bytes/);
});
