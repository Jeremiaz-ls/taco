// AI-IMPLEMENTED
// Carrega as variáveis do arquivo .env uma única vez e exporta valores já tratados.
// Variáveis que já existem no ambiente (ex.: nos testes) NÃO são sobrescritas pelo dotenv.
require("dotenv").config();

module.exports = {
  port: Number(process.env.PORT) || 3333,
  databaseUrl: process.env.DATABASE_URL,
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  nodeEnv: process.env.NODE_ENV || "development",
};
