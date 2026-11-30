import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";

process.env.JWT_SECRET = "segredo-de-teste-bem-longo-1234567890";
process.env.CEP_TIMEOUT_MS = "100";
process.env.ALLOWED_ORIGINS = "http://localhost:5173";

const { createApp } = await import("../src/app.js");
const { limparCache } = await import("../src/services/cepService.js");

const ADMIN = { email: "ana@exemplo.com", senha: "senha-do-lab" };
const COMUM = { email: "bruno@exemplo.com", senha: "senha-comum" };

const CEP_OK = "01001000";
const CEP_FALHA = "20040020";
const respostaViaCep = {
  cep: "01001-000",
  logradouro: "Praça da Sé",
  localidade: "São Paulo",
  uf: "SP",
};

let server;
let base;
let port;
const realFetch = globalThis.fetch;
let viacep = async () => {
  throw new Error("ViaCEP sem mock neste teste");
};

before(async () => {
  globalThis.fetch = (url, opts) =>
    String(url).startsWith("https://viacep.com.br") ? viacep(url, opts) : realFetch(url, opts);

  server = createApp().listen(0);
  await once(server, "listening");
  port = server.address().port;
  base = `http://127.0.0.1:${port}`;
});

after(() => {
  globalThis.fetch = realFetch;
  server.closeAllConnections?.();
  server.close();
});

beforeEach(() => limparCache());

async function login({ email, senha }) {
  const resp = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, senha }),
  });
  return resp;
}

async function tokenDe(usuario) {
  const resp = await login(usuario);
  const { token } = await resp.json();
  return token;
}

function get(path, token) {
  return fetch(`${base}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

function requisicaoComOrigin({ method, path, origin, headers = {} }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port, path, method, headers: { Origin: origin, ...headers } },
      (res) => {
        res.resume();
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers }));
      },
    );
    req.on("error", reject);
    req.end();
  });
}

test("login válido devolve 200 e um token JWT", async () => {
  const resp = await login(ADMIN);
  assert.equal(resp.status, 200);
  const { token } = await resp.json();
  assert.equal(token.split(".").length, 3);
});

test("login com senha errada devolve 401", async () => {
  const resp = await login({ email: ADMIN.email, senha: "errada" });
  assert.equal(resp.status, 401);
});

test("login com usuário inexistente devolve 401", async () => {
  const resp = await login({ email: "ninguem@exemplo.com", senha: "x" });
  assert.equal(resp.status, 401);
});

test("/cep sem token devolve 401 (acesso negado)", async () => {
  const resp = await get(`/cep/${CEP_OK}`);
  assert.equal(resp.status, 401);
});

test("/cep com token inválido devolve 401 (acesso negado)", async () => {
  const resp = await get(`/cep/${CEP_OK}`, "token.invalido.aqui");
  assert.equal(resp.status, 401);
});

test("/admin: sem token 401, token comum 403, token admin 200", async () => {
  assert.equal((await get("/admin")).status, 401);
  assert.equal((await get("/admin", await tokenDe(COMUM))).status, 403);
  assert.equal((await get("/admin", await tokenDe(ADMIN))).status, 200);
});

test("/cep com token válido devolve 200 com os dados do ViaCEP (sucesso)", async () => {
  viacep = async () => ({ ok: true, json: async () => respostaViaCep });

  const resp = await get(`/cep/${CEP_OK}`, await tokenDe(COMUM));
  assert.equal(resp.status, 200);
  const corpo = await resp.json();
  assert.equal(corpo.fonte, "viacep");
  assert.equal(corpo.dados.localidade, "São Paulo");
});

test("/cep com formato inválido devolve 400", async () => {
  const resp = await get("/cep/abc", await tokenDe(COMUM));
  assert.equal(resp.status, 400);
});

test("/cep de CEP inexistente devolve 404", async () => {
  viacep = async () => ({ ok: true, json: async () => ({ erro: "true" }) });

  const resp = await get("/cep/99999999", await tokenDe(COMUM));
  assert.equal(resp.status, 404);
});

test("/cep com ViaCEP fora do ar devolve 502 (falha externa)", async () => {
  viacep = async () => {
    throw new Error("ECONNREFUSED");
  };

  const resp = await get(`/cep/${CEP_FALHA}`, await tokenDe(COMUM));
  assert.equal(resp.status, 502);
});

test("/cep com ViaCEP lento estoura o timeout e devolve 504 (falha externa)", async () => {
  viacep = (url, { signal }) =>
    new Promise((_, reject) => {
      signal.addEventListener("abort", () =>
        reject(Object.assign(new Error("abortado"), { name: "AbortError" })),
      );
    });

  const resp = await get(`/cep/${CEP_FALHA}`, await tokenDe(COMUM));
  assert.equal(resp.status, 504);
});

test("fallback: CEP já consultado volta do cache quando o ViaCEP cai", async () => {
  const token = await tokenDe(COMUM);

  viacep = async () => ({ ok: true, json: async () => respostaViaCep });
  assert.equal((await get(`/cep/${CEP_OK}`, token)).status, 200);

  viacep = async () => {
    throw new Error("ECONNREFUSED");
  };
  const resp = await get(`/cep/${CEP_OK}`, token);
  assert.equal(resp.status, 200);
  const corpo = await resp.json();
  assert.equal(corpo.fonte, "cache");
  assert.ok(corpo.aviso);
});

test("CORS: origem permitida recebe o header Access-Control-Allow-Origin", async () => {
  const res = await requisicaoComOrigin({
    method: "GET",
    path: "/health",
    origin: "http://localhost:5173",
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers["access-control-allow-origin"], "http://localhost:5173");
});

test("CORS: origem não permitida é bloqueada com 403", async () => {
  const res = await requisicaoComOrigin({
    method: "GET",
    path: "/health",
    origin: "http://site-malicioso.com",
  });
  assert.equal(res.status, 403);
  assert.equal(res.headers["access-control-allow-origin"], undefined);
});

test("CORS: preflight OPTIONS permite o header Authorization", async () => {
  const res = await requisicaoComOrigin({
    method: "OPTIONS",
    path: `/cep/${CEP_OK}`,
    origin: "http://localhost:5173",
    headers: {
      "Access-Control-Request-Method": "GET",
      "Access-Control-Request-Headers": "authorization",
    },
  });
  assert.equal(res.status, 204);
  assert.match(res.headers["access-control-allow-headers"], /Authorization/i);
});
