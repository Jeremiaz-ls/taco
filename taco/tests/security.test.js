// Segurança da API em funcionamento real (Express + supertest): cabeçalhos, requestId, limite de
// corpo, limite de tentativas de login e logs sem dados sensíveis. As regras de cada peça
// isolada estão em tests/observability.test.js.
require("./helpers/testEnv");
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const defaultApp = require("../src/app");
const { createApp } = require("../src/createApp");
const prisma = require("../src/config/prisma");
const { createLogger } = require("../src/utils/logger");
const { cleanupByPrefix } = require("./helpers/cleanup");
const { createTestUser } = require("./helpers/auth");

const PREFIX = "__teste_seg__";
let user;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

before(async () => {
  user = await createTestUser(PREFIX, "ESTOQUISTA", "Usuario Seguranca");
});
after(async () => {
  await cleanupByPrefix(prisma, PREFIX);
  await prisma.$disconnect();
});

function memoryLogger() {
  const lines = [];
  return { lines, logger: createLogger({ level: "debug", stream: { write: (c) => lines.push(c) } }), parsed: () => lines.map((l) => JSON.parse(l)) };
}

describe("cabeçalhos de segurança", () => {
  test("respostas normais, de erro e 404 trazem os cabeçalhos; X-Powered-By não existe", async () => {
    for (const res of [await request(defaultApp).get("/api/health"), await request(defaultApp).get("/api/rota-que-nao-existe"), await request(defaultApp).get("/api/materials")]) {
      assert.equal(res.headers["x-content-type-options"], "nosniff");
      assert.equal(res.headers["x-frame-options"], "DENY");
      assert.equal(res.headers["referrer-policy"], "no-referrer");
      assert.match(res.headers["content-security-policy"], /default-src 'none'/);
      assert.equal(res.headers["cache-control"], "no-store");
      assert.equal(res.headers["x-powered-by"], undefined);
    }
  });

  test("HSTS só aparece em produção", async () => {
    assert.equal((await request(defaultApp).get("/api/health")).headers["strict-transport-security"], undefined);
    const prod = createApp({ production: true, logger: createLogger({ level: "silent" }) });
    assert.match((await request(prod).get("/api/health")).headers["strict-transport-security"], /max-age=/);
  });

  test("a autenticação continua exigida (os cabeçalhos não a substituem)", async () => {
    assert.equal((await request(defaultApp).get("/api/materials")).status, 401);
  });

  test("CORS continua funcionando para a origem do frontend e expõe X-Request-Id", async () => {
    const res = await request(defaultApp).options("/api/materials").set("Origin", "http://localhost:5173").set("Access-Control-Request-Method", "GET").set("Access-Control-Request-Headers", "authorization,x-request-id");
    assert.ok(res.status === 204 || res.status === 200);
    assert.equal(res.headers["access-control-allow-origin"], "http://localhost:5173");
    const real = await request(defaultApp).get("/api/health").set("Origin", "http://localhost:5173");
    assert.match(real.headers["access-control-expose-headers"], /X-Request-Id/);
  });
});

describe("requestId", () => {
  test("toda resposta traz X-Request-Id; o erro repete o mesmo id no corpo", async () => {
    const ok = await request(defaultApp).get("/api/health");
    assert.match(ok.headers["x-request-id"], UUID);
    const notFound = await request(defaultApp).get("/api/rota-que-nao-existe");
    assert.equal(notFound.body.requestId, notFound.headers["x-request-id"]);
    const unauthorized = await request(defaultApp).get("/api/materials");
    assert.equal(unauthorized.body.requestId, unauthorized.headers["x-request-id"]);
    assert.notEqual(ok.headers["x-request-id"], notFound.headers["x-request-id"]);
  });

  test("aceita um X-Request-Id seguro do cliente e ignora um inseguro", async () => {
    const mine = await request(defaultApp).get("/api/health").set("X-Request-Id", "cliente-abc-12345");
    assert.equal(mine.headers["x-request-id"], "cliente-abc-12345");
    const bad = await request(defaultApp).get("/api/health").set("X-Request-Id", "curto");
    assert.match(bad.headers["x-request-id"], UUID);
  });
});

describe("limite de tamanho do corpo", () => {
  test("corpo acima do limite → 413 JSON; abaixo do limite continua funcionando", async () => {
    const app = createApp({ bodyLimit: "1kb", logger: createLogger({ level: "silent" }) });
    const big = await request(app).post("/api/auth/login").send({ email: "a@b.com", password: "x".repeat(5000) });
    assert.equal(big.status, 413);
    assert.equal(big.body.code, "PAYLOAD_TOO_LARGE");
    assert.match(big.body.message, /1kb/);
    assert.ok(big.body.requestId);
    const small = await request(app).post("/api/auth/login").send({ email: "a@b.com", password: "pequena-senha-1" });
    assert.equal(small.status, 401); // chegou à regra de login normalmente
  });

  test("o limite padrão (100kb) recusa 200 KB e aceita operações normais", async () => {
    const big = await request(defaultApp).post("/api/auth/login").send({ email: "a@b.com", password: "x".repeat(200 * 1024) });
    assert.equal(big.status, 413);
    assert.equal((await request(defaultApp).post("/api/auth/login").send({ email: "a@b.com", password: "pequena-senha-1" })).status, 401);
  });

  test("JSON inválido → 400", async () => {
    const res = await request(defaultApp).post("/api/auth/login").set("Content-Type", "application/json").send("{ isto não é json");
    assert.equal(res.status, 400);
    assert.equal(res.body.code, "INVALID_JSON");
  });
});

describe("limite de tentativas de login", () => {
  test("estourado o limite o login responde 429 com Retry-After, mesmo para a senha correta", async () => {
    const app = createApp({ loginRateMax: 3, loginRateWindowMs: 60_000, logger: createLogger({ level: "silent" }) });
    const attempt = (password) => request(app).post("/api/auth/login").send({ email: user.user.email, password });
    for (let i = 0; i < 3; i++) assert.equal((await attempt("senha-errada-123")).status, 401, `tentativa ${i + 1}`);
    const blocked = await attempt("senha-errada-123");
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers["retry-after"]) > 0);
    assert.equal(blocked.headers["ratelimit-remaining"], "0");
    assert.equal((await attempt(user.password)).status, 429); // continua bloqueado dentro da janela
  });

  test("a contagem é por IP: outro IP (via proxy confiável) não é afetado", async () => {
    const app = createApp({ loginRateMax: 2, trustProxy: "1", logger: createLogger({ level: "silent" }) });
    const attempt = (ip) => request(app).post("/api/auth/login").set("X-Forwarded-For", ip).send({ email: user.user.email, password: "errada-errada-1" });
    await attempt("203.0.113.10");
    await attempt("203.0.113.10");
    assert.equal((await attempt("203.0.113.10")).status, 429);
    assert.equal((await attempt("203.0.113.99")).status, 401);
  });

  test("não limita as demais rotas e a janela padrão deixa o uso legítimo passar", async () => {
    const app = createApp({ loginRateMax: 1, logger: createLogger({ level: "silent" }) });
    for (let i = 0; i < 10; i++) assert.equal((await request(app).get("/api/health")).status, 200);
    const normal = await request(defaultApp).post("/api/auth/login").send({ email: user.user.email, password: user.password });
    assert.equal(normal.status, 200);
  });
});

describe("logs estruturados em funcionamento", () => {
  test("registra método, rota, status, duração e requestId; não registra senha nem token", async () => {
    const mem = memoryLogger();
    const app = createApp({ logger: mem.logger });
    const login = await request(app).post("/api/auth/login").send({ email: user.user.email, password: user.password });
    assert.equal(login.status, 200);
    const token = login.body.data.token;
    await request(app).get("/api/auth/me?token=" + token).set("Authorization", `Bearer ${token}`);
    await request(app).get("/api/rota-que-nao-existe");

    const lines = mem.parsed();
    const loginLine = lines.find((l) => l.path === "/api/auth/login");
    assert.equal(loginLine.msg, "http_request");
    assert.equal(loginLine.method, "POST");
    assert.equal(loginLine.status, 200);
    assert.equal(loginLine.route, "/api/auth/login");
    assert.equal(typeof loginLine.durationMs, "number");
    assert.equal(loginLine.requestId, login.headers["x-request-id"]);
    assert.ok(Date.parse(loginLine.time));

    const meLine = lines.find((l) => l.path === "/api/auth/me");
    assert.equal(meLine.userId, user.user.id);
    assert.equal(lines.find((l) => l.path === "/api/rota-que-nao-existe").level, "warn");

    const everything = mem.lines.join("");
    assert.ok(!everything.includes(user.password), "a senha apareceu no log");
    assert.ok(!everything.includes(token), "o token apareceu no log");
  });
});
