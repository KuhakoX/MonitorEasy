import assert from "node:assert/strict";
import test from "node:test";
import {
  criarUrlDownloadMaterial,
  criarUrlPreviewMaterial,
  detalhesErroStorage,
  validarConfiguracaoStorage,
} from "./storage.js";

function criarChaveLegada(claims) {
  return [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ),
    Buffer.from(JSON.stringify(claims)).toString("base64url"),
    "signature",
  ].join(".");
}

test("rejects a service role key from another Supabase project", () => {
  const chave = criarChaveLegada({
    ref: "other-project",
    role: "service_role",
  });

  assert.throws(
    () =>
      validarConfiguracaoStorage(
        "https://current-project.supabase.co",
        chave,
      ),
    /SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY devem pertencer ao mesmo projeto/,
  );
});

test("accepts matching legacy service role and new secret keys", () => {
  const chaveLegada = criarChaveLegada({
    ref: "current-project",
    role: "service_role",
  });

  assert.doesNotThrow(() =>
    validarConfiguracaoStorage(
      "https://current-project.supabase.co",
      chaveLegada,
    ),
  );
  assert.doesNotThrow(() =>
    validarConfiguracaoStorage(
      "https://current-project.supabase.co",
      "sb_secret_test_value",
    ),
  );
});

test("rejects publishable keys for the backend Storage credential", () => {
  assert.throws(
    () =>
      validarConfiguracaoStorage(
        "https://current-project.supabase.co",
        "sb_publishable_test_value",
      ),
    /SUPABASE_SERVICE_ROLE_KEY deve ser uma chave secreta/,
  );
});

test("provides useful Storage diagnostics without exposing backend secrets", () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = "https://project.example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_value";

  try {
    const detalhe = detalhesErroStorage({
      statusCode: 403,
      error: "Unauthorized",
      message:
        "Request to https://project.example.supabase.co failed with sb_secret_test_value",
      cause: {
        code: "ENOTFOUND",
        message: "getaddrinfo ENOTFOUND project.example.supabase.co",
      },
    });

    assert.match(detalhe, /HTTP 403/);
    assert.match(detalhe, /Unauthorized/);
    assert.match(detalhe, /Causa ENOTFOUND/);
    assert.doesNotMatch(detalhe, /project\.example/);
    assert.doesNotMatch(detalhe, /sb_secret_test_value/);
  } finally {
    if (originalUrl === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = originalUrl;
    }

    if (originalKey === undefined) {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    } else {
      process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    }
  }
});

test("creates inline preview URLs without changing download URLs", async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const requisicoes = [];
  process.env.SUPABASE_URL = "https://current-project.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = criarChaveLegada({
    ref: "current-project",
    role: "service_role",
  });
  globalThis.fetch = async (url, options) => {
    requisicoes.push({ url: String(url), options });
    return new Response(
      JSON.stringify({
        signedURL:
          "/object/sign/monitor-materials/2/foto.png?token=preview-token",
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  };

  try {
    const urlPreview = await criarUrlPreviewMaterial("2/foto.png");
    const urlDownload = await criarUrlDownloadMaterial("2/foto.png");

    assert.equal(new URL(urlPreview).searchParams.has("download"), false);
    assert.equal(new URL(urlDownload).searchParams.has("download"), true);
    assert.deepEqual(
      requisicoes.map(({ options }) => JSON.parse(options.body).expiresIn),
      [3600, 300],
    );
  } finally {
    globalThis.fetch = originalFetch;

    if (originalUrl === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = originalUrl;
    }

    if (originalKey === undefined) {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    } else {
      process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    }
  }
});
