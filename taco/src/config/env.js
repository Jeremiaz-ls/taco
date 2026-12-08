// AI-IMPLEMENTED
// Carrega as variáveis do arquivo .env uma única vez e exporta valores já tratados.
// Variáveis que já existem no ambiente (ex.: nos testes) NÃO são sobrescritas pelo dotenv.
require("dotenv").config();

module.exports = {
  port: Number(process.env.PORT) || 3333,
  databaseUrl: process.env.DATABASE_URL,
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  nodeEnv: process.env.NODE_ENV || "development",
  // Fuso usado para agrupar movimentações por dia e interpretar filtros de data.
  timezone: process.env.APP_TIMEZONE || "America/Sao_Paulo",
  isProduction: process.env.NODE_ENV === "production",
  // Tamanho máximo do corpo JSON de uma requisição (formato do Express/bytes: "100kb", "1mb").
  bodyLimit: process.env.BODY_LIMIT || "100kb",
  // Limite do login por IP: no máximo LOGIN_RATE_MAX tentativas a cada LOGIN_RATE_WINDOW_MS.
  loginRateMax: Number(process.env.LOGIN_RATE_MAX) || 20,
  loginRateWindowMs: Number(process.env.LOGIN_RATE_WINDOW_MS) || 15 * 60_000,
  // Quantos proxies confiáveis existem na frente da API (para o req.ip correto). Vazio = nenhum.
  trustProxy: process.env.TRUST_PROXY || "",
};
