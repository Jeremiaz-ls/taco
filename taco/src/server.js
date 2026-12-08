// Ponto de entrada: abre a porta HTTP, registra erros fatais e encerra a conexão com o banco ao parar.
const app = require("./app");
const prisma = require("./config/prisma");
const { port } = require("./config/env");
const { createLogger, serializeError } = require("./utils/logger");

const logger = createLogger();
const server = app.listen(port, () => {
  logger.info("server_started", { port, url: `http://localhost:${port}/api` });
});

async function shutdown(signal) {
  logger.info("server_stopping", { signal });
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

// Erros fora de uma requisição também deixam rastro estruturado antes de o processo cair.
process.on("unhandledRejection", (reason) => {
  logger.error("unhandled_rejection", { error: serializeError(reason) });
});
process.on("uncaughtException", (error) => {
  logger.error("uncaught_exception", { error: serializeError(error) });
  process.exit(1);
});
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
