import assert from "node:assert/strict";
import { test } from "node:test";
import {
  incluirUrlFotoPerfil,
  incluirUrlFotoPerfilOpcional,
} from "./profilePhoto.js";

test("returns a signed photo URL without exposing its storage path", async () => {
  const usuario = await incluirUrlFotoPerfil(
    { id: 12, fotoPerfilPath: "profile-photos/12/photo.webp" },
    async (caminho) => `signed:${caminho}`,
  );

  assert.deepEqual(usuario, {
    id: 12,
    fotoPerfil: "signed:profile-photos/12/photo.webp",
  });
});

test("returns null when the user has no profile photo", async () => {
  const usuario = await incluirUrlFotoPerfil({ id: 12, fotoPerfilPath: null });

  assert.deepEqual(usuario, { id: 12, fotoPerfil: null });
});

test("keeps monitor data and marks the photo unavailable when signing fails", async () => {
  let erroRegistrado;
  const usuario = await incluirUrlFotoPerfilOpcional(
    { id: 12, nome: "Monitor", fotoPerfilPath: "profile-photos/12/photo.webp" },
    (error) => {
      erroRegistrado = error;
    },
    async () => {
      throw new Error("Storage unavailable");
    },
  );

  assert.equal(erroRegistrado.message, "Storage unavailable");
  assert.deepEqual(usuario, {
    id: 12,
    nome: "Monitor",
    fotoPerfil: null,
    fotoPerfilIndisponivel: true,
  });
  assert.equal("fotoPerfilPath" in usuario, false);
});
