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
// O limite de tentativas de login por IP (padrão 20 por 15 min) é para uso real. Nos testes a API recebe
// dezenas de logins do mesmo IP (127.0.0.1): sobe o limite aqui. O comportamento do limitador é
// testado em tests/security.test.js com uma instância própria (createApp) e limites baixos.
process.env.LOGIN_RATE_MAX = process.env.LOGIN_RATE_MAX || "100000";
