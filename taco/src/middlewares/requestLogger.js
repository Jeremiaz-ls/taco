// Identifica cada requisição (requestId) e escreve UM log de acesso quando ela termina:
// método, rota, status, duração e usuário. Não registra corpo, cabeçalhos nem query string
// (podem conter senhas, tokens ou dados pessoais).
const { randomUUID } = require("node:crypto");

// Aceita um X-Request-Id vindo de fora (ex.: proxy) apenas se for seguro: evita "injeção de log".
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

function requestLogger(logger) {
  return function requestLoggerMiddleware(req, res, next) {
    const incoming = req.get("x-request-id");
    const requestId = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
    req.id = requestId;
    req.log = logger.child({ requestId });
    res.setHeader("X-Request-Id", requestId);

    const startedAt = process.hrtime.bigint();
    let logged = false;

    const finish = (aborted) => {
      if (logged) return;
      logged = true;
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const status = res.statusCode;
      const fields = {
        method: req.method,
        path: (req.originalUrl || req.url || "").split("?")[0],
        route: req.route ? `${req.baseUrl || ""}${req.route.path}` : undefined, // padrão da rota (ex.: /api/materials/:id)
        status,
        durationMs: Math.round(durationMs * 10) / 10,
        userId: req.user?.id,
        ip: req.ip,
      };
      if (aborted) req.log.warn("http_request_aborted", fields);
      else if (status >= 500) req.log.error("http_request", fields);
      else if (status >= 400) req.log.warn("http_request", fields);
      else req.log.info("http_request", fields);
    };

    res.on("finish", () => finish(false));
    res.on("close", () => finish(!res.writableFinished)); // conexão fechada antes de responder
    next();
  };
}

module.exports = { requestLogger, SAFE_REQUEST_ID };
