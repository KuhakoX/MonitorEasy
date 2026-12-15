import { createClient } from "@supabase/supabase-js";

const BUCKET_NAME = "monitor-materials";
let clienteStorage;

export function validarConfiguracaoStorage(supabaseUrl, chaveStorage) {
  if (chaveStorage.startsWith("sb_secret_")) {
    return;
  }

  if (chaveStorage.startsWith("sb_publishable_")) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY deve ser uma chave secreta do projeto Supabase.",
    );
  }

  const segmentoPayload = chaveStorage.split(".")[1];

  if (!segmentoPayload) {
    return;
  }

  let claims;

  try {
    claims = JSON.parse(Buffer.from(segmentoPayload, "base64url").toString());
  } catch {
    return;
  }

  if (claims.role && claims.role !== "service_role") {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY deve ser uma chave secreta do projeto Supabase.",
    );
  }

  const hostname = new URL(supabaseUrl).hostname;
  const projectRef = hostname.match(/^([^.]+)\.supabase\.co$/)?.[1];

  if (projectRef && claims.ref && projectRef !== claims.ref) {
    throw new Error(
      "SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY devem pertencer ao mesmo projeto Supabase.",
    );
  }
}

export function detalhesErroStorage(error) {
  const status = error?.statusCode || error?.status;
  const codigo = typeof error?.error === "string" ? error.error : "";
  const codigoCausa =
    typeof error?.cause?.code === "string" ? error.cause.code : "";
  const mensagemCausa =
    typeof error?.cause?.message === "string" ? error.cause.message.trim() : "";
  const mensagem =
    typeof error?.message === "string" && error.message.trim()
      ? error.message.trim()
      : "Erro sem detalhes retornados pelo Supabase Storage.";
  let detalhe = [
    status ? `HTTP ${status}` : "",
    codigo,
    mensagem,
    codigoCausa ? `Causa ${codigoCausa}` : "",
    mensagemCausa,
  ]
    .filter(Boolean)
    .join(" - ");
  const supabaseUrl = process.env.SUPABASE_URL;
  let supabaseHost = "";

  if (supabaseUrl) {
    try {
      supabaseHost = new URL(supabaseUrl).host;
    } catch {
      supabaseHost = "";
    }
  }

  const segredos = [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    supabaseUrl,
    supabaseHost,
  ].filter(Boolean);

  for (const segredo of segredos) {
    detalhe = detalhe.split(segredo).join("[redigido]");
  }

  return detalhe
    .replace(/Bearer\s+\S+/gi, "Bearer [redigido]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redigido]")
    .slice(0, 400);
}

function getStorage() {
  if (clienteStorage) {
    return clienteStorage;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no backend para usar materiais.",
    );
  }

  validarConfiguracaoStorage(supabaseUrl, serviceRoleKey);

  clienteStorage = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }).storage.from(BUCKET_NAME);

  return clienteStorage;
}

export async function criarUrlUploadMaterial(caminho) {
  const { data, error } = await getStorage().createSignedUploadUrl(caminho, {
    upsert: false,
  });

  if (error) {
    throw error;
  }

  return data.signedUrl;
}

export async function criarUrlUploadFotoPerfil(caminho) {
  return criarUrlUploadMaterial(caminho);
}

export async function materialExiste(caminho) {
  const separador = caminho.lastIndexOf("/");
  const pasta = caminho.slice(0, separador);
  const nome = caminho.slice(separador + 1);
  const { data, error } = await getStorage().list(pasta, {
    limit: 100,
    search: nome,
  });

  if (error) {
    throw error;
  }

  return data.some((arquivo) => arquivo.name === nome);
}

export async function baixarConteudoMaterial(caminho) {
  const { data, error } = await getStorage().download(caminho);

  if (error) {
    throw error;
  }

  return Buffer.from(await data.arrayBuffer());
}

export async function criarUrlDownloadMaterial(caminho) {
  const { data, error } = await getStorage().createSignedUrl(caminho, 300, {
    download: true,
  });

  if (error) {
    throw error;
  }

  return data.signedUrl;
}

export async function criarUrlPreviewMaterial(caminho) {
  const { data, error } = await getStorage().createSignedUrl(caminho, 3600);

  if (error) {
    throw error;
  }

  return data.signedUrl;
}

export async function criarUrlFotoPerfil(caminho) {
  const { data, error } = await getStorage().createSignedUrl(caminho, 7200);

  if (error) {
    throw error;
  }

  return data.signedUrl;
}

export async function removerArquivosMaterial(caminhos) {
  if (caminhos.length === 0) {
    return;
  }

  const { error } = await getStorage().remove(caminhos);

  if (error) {
    throw error;
  }
}

export async function removerArquivoMaterial(caminho) {
  return removerArquivosMaterial([caminho]);
}
