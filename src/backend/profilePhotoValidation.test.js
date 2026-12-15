import assert from "node:assert/strict";
import test from "node:test";
import {
  TAMANHO_MAXIMO_FOTO_PERFIL,
  validarArquivoFotoPerfil,
  validarDadosFotoPerfil,
} from "./profilePhotoValidation.js";

test("accepts supported profile photo formats within the size limit", () => {
  assert.deepEqual(
    validarDadosFotoPerfil({
      fileName: "foto.png",
      contentType: "image/png",
      fileSize: 1024,
    }),
    {
      fileName: "foto.png",
      contentType: "image/png",
      fileSize: 1024,
    },
  );
  assert.equal(
    validarDadosFotoPerfil({
      fileName: "foto.gif",
      contentType: "image/gif",
      fileSize: 1024,
    }),
    null,
  );
  assert.equal(
    validarDadosFotoPerfil({
      fileName: "foto.jpg",
      contentType: "image/jpeg",
      fileSize: TAMANHO_MAXIMO_FOTO_PERFIL + 1,
    }),
    null,
  );
  assert.equal(validarDadosFotoPerfil(null), null);
});

test("validates uploaded image signatures instead of trusting the MIME type", () => {
  assert.equal(
    validarArquivoFotoPerfil(
      Buffer.from([0xff, 0xd8, 0xff, 0x00]),
      "image/jpeg",
    ),
    true,
  );
  assert.equal(
    validarArquivoFotoPerfil(
      Buffer.from([0xff, 0xd8, 0xff, 0x00]),
      "image/png",
    ),
    false,
  );
  assert.equal(
    validarArquivoFotoPerfil(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      "image/png",
    ),
    true,
  );
  assert.equal(
    validarArquivoFotoPerfil(
      Buffer.from("RIFF0000WEBP"),
      "image/webp",
    ),
    true,
  );
  assert.equal(
    validarArquivoFotoPerfil(
      Buffer.alloc(TAMANHO_MAXIMO_FOTO_PERFIL + 1),
      "image/jpeg",
    ),
    false,
  );
});
