// Logs estruturados, requestId, cabeçalhos de segurança, limitador de taxa e tratamento de erros.
// Teste puro de módulos (sem banco e sem subir o servidor): usa requisição/resposta simuladas.
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createLogger, sanitize, defaultLevel } = require("../src/utils/logger");
const { requestLogger } = require("../src/middlewares/requestLogger");
const { securityHeaders } = require("../src/middlewares/securityHeaders");
const { createRateLimiter } = require("../src/middlewares/rateLimit");
const { createErrorHandler, notFoundHandler } = require("../src/middlewares/errorHandler");
const { AppError, TooManyRequestsError } = require("../src/errors/AppError");

function memoryLogger(level = "debug") {
  const lines = [];
  const logger = createLogger({ level, stream: { write: (chunk) => lines.push(chunk) }, now: () => new Date("2026-12-07T12:00:00.000Z") });
  return { logger, lines, parsed: () => lines.map((l) => JSON.parse(l)) };
}

function fakeRes() {
  const res = new EventEmitter();
  res.headers = {};
  res.statusCode = 200;
  res.writableFinished = false;
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
}
const fakeReq = (extra = {}) => ({ method: "GET", originalUrl: "/api/materials?search=a", url: "/api/materials", ip: "10.0.0.1", get: () => undefined, ...extra });

describe("logger estruturado", () => {
  test("escreve uma linha de JSON com data/hora, nível, mensagem e campos", () => {
    const { logger, lines, parsed } = memoryLogger();
    logger.info("exemplo", { a: 1 });
    assert.equal(lines.length, 1);
    assert.ok(lines[0].endsWith("\n"));
    assert.deepEqual(parsed()[0], { time: "2026-12-07T12:00:00.000Z", level: "info", msg: "exemplo", a: 1 });
  });

  test("respeita o nível mínimo e 'silent' desliga tudo", () => {
    const warn = memoryLogger("warn");
    warn.logger.info("ignorado");
    warn.logger.warn("visível");
    assert.deepEqual(warn.parsed().map((l) => l.msg), ["visível"]);
    const silent = memoryLogger("silent");
    silent.logger.error("nada");
    assert.equal(silent.lines.length, 0);
  });

  test("em teste o padrão é silencioso; fora dele é info; LOG_LEVEL manda", () => {
    assert.equal(defaultLevel({ NODE_ENV: "test" }), "silent");
    assert.equal(defaultLevel({ NODE_ENV: "development" }), "info");
    assert.equal(defaultLevel({ NODE_ENV: "test", LOG_LEVEL: "debug" }), "debug");
    assert.equal(defaultLevel({ LOG_LEVEL: "valor-invalido" }), "info");
  });

  test("oculta campos sensíveis em qualquer profundidade", () => {
    const { logger, lines } = memoryLogger();
    logger.info("login", {
      email: "a@b.com",
      password: "SenhaSecreta123",
      body: { newPassword: "OutraSenha456", nested: { Authorization: "Bearer abc.def.ghi", token: "t0k3n" } },
      headers: { cookie: "sid=1", "x-api-key": "k" },
      passwordHash: "scrypt$16384$8$1$abc$def",
    });
    const text = lines.join("");
    for (const secret of ["SenhaSecreta123", "OutraSenha456", "abc.def.ghi", "t0k3n", "sid=1", "scrypt$"]) assert.ok(!text.includes(secret), secret);
    assert.ok(text.includes("a@b.com")); // dados comuns continuam
    assert.ok(text.includes("[REDACTED]"));
  });

  test("serializa erros (com stack no log) e trata referências circulares", () => {
    const { logger, parsed } = memoryLogger();
    const err = new Error("falhou");
    err.code = "P2002";
    const loop = { nome: "x" };
    loop.self = loop;
    logger.error("boom", { error: err, loop });
    const line = parsed()[0];
    assert.equal(line.error.name, "Error");
    assert.equal(line.error.message, "falhou");
    assert.equal(line.error.code, "P2002");
    assert.match(line.error.stack, /falhou/);
    assert.equal(line.loop.self, "[Circular]");
  });

  test("child repete campos fixos (ex.: requestId) sem alterar o logger pai", () => {
    const { logger, parsed } = memoryLogger();
    const child = logger.child({ requestId: "abc12345" });
    child.info("a");
    logger.info("b");
    assert.equal(parsed()[0].requestId, "abc12345");
    assert.equal(parsed()[1].requestId, undefined);
  });

  test("sanitize trunca textos enormes", () => {
    assert.ok(sanitize("x".repeat(5000)).length < 1100);
  });
});

describe("requestId e log de acesso", () => {
  function run({ headers = {}, status = 200, user, route } = {}) {
    const mem = memoryLogger();
    const req = fakeReq({ get: (name) => headers[name.toLowerCase()], user, route, baseUrl: "/api" });
    const res = fakeRes();
    res.statusCode = status;
    let nextCalled = false;
    requestLogger(mem.logger)(req, res, () => { nextCalled = true; });
    res.emit("finish");
    return { mem, req, res, nextCalled };
  }

  test("gera um requestId, devolve no cabeçalho X-Request-Id e o inclui no log", () => {
    const { mem, req, res, nextCalled } = run({ user: { id: 7 }, route: { path: "/materials/:id" } });
    assert.ok(nextCalled);
    assert.match(req.id, /^[0-9a-f-]{36}$/);
    assert.equal(res.headers["x-request-id"], req.id);
    const [line] = mem.parsed();
    assert.equal(line.msg, "http_request");
    assert.equal(line.requestId, req.id);
    assert.equal(line.method, "GET");
    assert.equal(line.path, "/api/materials"); // sem query string
    assert.equal(line.route, "/api/materials/:id");
    assert.equal(line.status, 200);
    assert.equal(typeof line.durationMs, "number");
    assert.equal(line.userId, 7);
    assert.equal(line.time, "2026-12-07T12:00:00.000Z");
    assert.equal(line.level, "info");
  });

  test("não registra a query string (pode conter dados sensíveis)", () => {
    const { mem } = run();
    assert.ok(!mem.lines.join("").includes("search=a"));
  });

  test("reaproveita um X-Request-Id seguro e descarta um inseguro (injeção de log)", () => {
    assert.equal(run({ headers: { "x-request-id": "front-123456" } }).req.id, "front-123456");
    const bad = run({ headers: { "x-request-id": 'x"\n{"level":"error"}' } });
    assert.match(bad.req.id, /^[0-9a-f-]{36}$/);
    assert.equal(bad.mem.lines.length, 1); // uma única linha: nada foi injetado
    assert.equal(run({ headers: { "x-request-id": "curto" } }).req.id.length, 36);
  });

  test("o nível do log segue o status: 4xx warn, 5xx error", () => {
    assert.equal(run({ status: 404 }).mem.parsed()[0].level, "warn");
    assert.equal(run({ status: 500 }).mem.parsed()[0].level, "error");
  });

  test("loga uma única vez por requisição e marca conexão encerrada antes da resposta", () => {
    const mem = memoryLogger();
    const req = fakeReq();
    const res = fakeRes();
    requestLogger(mem.logger)(req, res, () => {});
    res.emit("finish");
    res.emit("close");
    assert.equal(mem.lines.length, 1);

    const mem2 = memoryLogger();
    const res2 = fakeRes();
    requestLogger(mem2.logger)(fakeReq(), res2, () => {});
    res2.emit("close"); // writableFinished = false → abortada
    assert.equal(mem2.parsed()[0].msg, "http_request_aborted");
  });

  test("req.log carrega o requestId para os logs feitos durante a requisição", () => {
    const { mem, req } = run();
    req.log.info("dentro_do_handler");
    assert.equal(mem.parsed().at(-1).requestId, req.id);
  });
});

describe("cabeçalhos de segurança", () => {
  test("define os cabeçalhos esperados", () => {
    const res = fakeRes();
    let next = false;
    securityHeaders()({}, res, () => { next = true; });
    assert.ok(next);
    assert.match(res.headers["content-security-policy"], /default-src 'none'/);
    assert.match(res.headers["content-security-policy"], /frame-ancestors 'none'/);
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["x-frame-options"], "DENY");
    assert.equal(res.headers["referrer-policy"], "no-referrer");
    assert.equal(res.headers["cross-origin-opener-policy"], "same-origin");
    assert.equal(res.headers["cache-control"], "no-store");
    assert.ok(res.headers["permissions-policy"]);
  });

  test("HSTS só em produção", () => {
    const dev = fakeRes();
    securityHeaders({ production: false })({}, dev, () => {});
    assert.equal(dev.headers["strict-transport-security"], undefined);
    const prod = fakeRes();
    securityHeaders({ production: true })({}, prod, () => {});
    assert.match(prod.headers["strict-transport-security"], /max-age=\d+/);
  });
});

describe("limitador de taxa", () => {
  function hit(limiter, req = { ip: "1.1.1.1" }) {
    const res = fakeRes();
    try {
      limiter(req, res, () => { res.passed = true; });
    } catch (error) {
      res.error = error;
    }
    return res;
  }

  test("deixa passar até o limite e responde 429 (TooManyRequestsError) depois", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 3, now: () => 1000 });
    for (let i = 0; i < 3; i++) assert.ok(hit(limiter).passed, `tentativa ${i + 1}`);
    const blocked = hit(limiter);
    assert.ok(!blocked.passed);
    assert.ok(blocked.error instanceof TooManyRequestsError);
    assert.equal(blocked.error.statusCode, 429);
    assert.equal(blocked.headers["retry-after"], "60");
    assert.equal(blocked.headers["ratelimit-remaining"], "0");
  });

  test("cada IP tem a sua própria contagem", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1, now: () => 0 });
    assert.ok(hit(limiter, { ip: "1.1.1.1" }).passed);
    assert.ok(hit(limiter, { ip: "2.2.2.2" }).passed);
    assert.ok(hit(limiter, { ip: "1.1.1.1" }).error);
  });

  test("a janela expira e o usuário legítimo volta a poder tentar", () => {
    let time = 0;
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2, now: () => time });
    hit(limiter); hit(limiter);
    assert.ok(hit(limiter).error);
    time = 60_001;
    assert.ok(hit(limiter).passed);
  });

  test("informa o limite e o restante nos cabeçalhos", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 5, now: () => 0 });
    const res = hit(limiter);
    assert.equal(res.headers["ratelimit-limit"], "5");
    assert.equal(res.headers["ratelimit-remaining"], "4");
  });

  test("reset() zera as contagens", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1, now: () => 0 });
    hit(limiter);
    assert.ok(hit(limiter).error);
    limiter.reset();
    assert.ok(hit(limiter).passed);
  });
});

describe("tratamento de erros", () => {
  function handle(err, { bodyLimit = "100kb" } = {}) {
    const mem = memoryLogger();
    const req = fakeReq({ id: "req-12345678", log: mem.logger.child({ requestId: "req-12345678" }) });
    const res = fakeRes();
    createErrorHandler({ bodyLimit })(err, req, res, () => {});
    return { res, mem };
  }

  test("AppError vira a resposta HTTP correspondente, com requestId", () => {
    const { res } = handle(new AppError("Regra violada.", 409, [{ field: "x", message: "y" }], "CODIGO"));
    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.body, { message: "Regra violada.", errors: [{ field: "x", message: "y" }], code: "CODIGO", requestId: "req-12345678" });
  });

  test("erro inesperado: cliente recebe mensagem genérica + requestId; o stack só vai para o log", () => {
    const secret = new Error('connect ECONNREFUSED postgresql://taco:SenhaDoBanco@localhost/taco');
    const { res, mem } = handle(secret);
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { message: "Erro interno do servidor.", requestId: "req-12345678" });
    const sent = JSON.stringify(res.body);
    assert.ok(!sent.includes("ECONNREFUSED") && !sent.includes("SenhaDoBanco") && !sent.includes("at "));
    const [line] = mem.parsed();
    assert.equal(line.level, "error");
    assert.equal(line.msg, "unhandled_error");
    assert.equal(line.requestId, "req-12345678");
    assert.match(line.error.stack, /ECONNREFUSED/);
    assert.equal(line.path, "/api/materials"); // sem query string
  });

  test("corpo grande demais → 413; JSON inválido → 400", () => {
    const tooLarge = handle(Object.assign(new Error("request entity too large"), { type: "entity.too.large", status: 413 }), { bodyLimit: "2kb" });
    assert.equal(tooLarge.res.statusCode, 413);
    assert.equal(tooLarge.res.body.code, "PAYLOAD_TOO_LARGE");
    assert.match(tooLarge.res.body.message, /2kb/);
    assert.equal(tooLarge.mem.lines.length, 0); // erro do cliente: não é "erro inesperado"
    const bad = handle(Object.assign(new SyntaxError("Unexpected token"), { type: "entity.parse.failed" }));
    assert.equal(bad.res.statusCode, 400);
    assert.equal(bad.res.body.code, "INVALID_JSON");
  });

  test("rota inexistente: 404 sem a query string e com requestId", () => {
    const res = fakeRes();
    notFoundHandler(fakeReq({ id: "abcdef123", originalUrl: "/api/xyz?token=segredo" }), res);
    assert.equal(res.statusCode, 404);
    assert.ok(!JSON.stringify(res.body).includes("segredo"));
    assert.equal(res.body.requestId, "abcdef123");
  });
});
