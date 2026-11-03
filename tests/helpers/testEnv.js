// AI-IMPLEMENTED
// IMPORTANTE: este arquivo deve ser o PRIMEIRO require de cada teste.
// Ele troca o banco para "taco_test" antes de a aplicação ser carregada.
require("dotenv").config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL não definida. Crie o arquivo .env a partir de .env.example.");
}
const testUrl = new URL(process.env.DATABASE_URL);
testUrl.pathname = "/taco_test";
process.env.DATABASE_URL = testUrl.toString();
process.env.NODE_ENV = "test";
