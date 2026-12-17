import assert from "node:assert/strict";
import { test } from "node:test";
import { incluirUrlFotoPerfil } from "./profilePhoto.js";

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
