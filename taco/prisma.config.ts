// Configuração da CLI do Prisma (versão 7+).
// A URL do banco vem do .env (DATABASE_URL). O fallback abaixo existe apenas para
// que "prisma generate" funcione mesmo antes de você criar o arquivo .env.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // Seed de DESENVOLVIMENTO (fictício, com proteção contra produção). Veja prisma/seed-guard.js.
    seed: "node prisma/seed.dev.js",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "postgresql://taco:taco@localhost:5432/taco?schema=public",
  },
});
