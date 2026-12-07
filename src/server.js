// AI-IMPLEMENTED
// Ponto de entrada: abre a porta HTTP e encerra a conexão com o banco ao parar o processo.
const app = require("./app");
const prisma = require("./config/prisma");
const { port } = require("./config/env");

const server = app.listen(port, () => {
  console.log(`TACO API rodando em http://localhost:${port}/api`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
