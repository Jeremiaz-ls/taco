// Fábrica da aplicação Express. Existe como função para que os testes montem uma instância com
// outra configuração (limites menores, logger em memória) sem mexer em variáveis de ambiente.
// src/app.js exporta a instância padrão; src/server.js abre a porta.
const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const routes = require("./routes");
const { loadUser } = require("./middlewares/auth");
const { resolveActor } = require("./middlewares/actor");
const { requestLogger } = require("./middlewares/requestLogger");
const { securityHeaders } = require("./middlewares/securityHeaders");
const { createRateLimiter } = require("./middlewares/rateLimit");
const { notFoundHandler, createErrorHandler } = require("./middlewares/errorHandler");
const { createLogger } = require("./utils/logger");

function createApp(options = {}) {
  const {
    logger = createLogger(),
    bodyLimit = env.bodyLimit,
    loginRateMax = env.loginRateMax,
    loginRateWindowMs = env.loginRateWindowMs,
    production = env.isProduction,
    trustProxy = env.trustProxy,
  } = options;

  const app = express();
  app.disable("x-powered-by");
  if (trustProxy) app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === "true" ? true : trustProxy);

  // 1) identifica a requisição e registra o acesso; 2) cabeçalhos de segurança; 3) CORS; 4) corpo limitado.
  app.use(requestLogger(logger));
  app.use(securityHeaders({ production }));
  app.use(
    cors({
      origin: env.corsOrigin,
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
      exposedHeaders: ["X-Request-Id", "Retry-After", "RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset"],
    }),
  );
  app.use(express.json({ limit: bodyLimit }));

  // Limite de tentativas no login (por IP). Vem ANTES das rotas; o limite por e-mail
  // (falhas) continua em services/authService.js.
  const loginLimiter = createRateLimiter({ windowMs: loginRateWindowMs, max: loginRateMax });
  app.post("/api/auth/login", loginLimiter);

  app.use(loadUser);
  app.use(resolveActor);
  app.use("/api", routes);

  app.use(notFoundHandler);
  app.use(createErrorHandler({ bodyLimit }));

  app.locals.loginLimiter = loginLimiter; // exposto para os testes
  return app;
}

module.exports = { createApp };
