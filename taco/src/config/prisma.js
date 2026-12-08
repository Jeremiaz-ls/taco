// AI-IMPLEMENTED
// Cria a instância única do Prisma Client. A partir do Prisma 7 o cliente recebe um
// "adapter" de driver; aqui usamos o driver oficial "pg" do PostgreSQL.
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { databaseUrl } = require("./env");

if (!databaseUrl) {
  throw new Error("DATABASE_URL não definida. Copie .env.example para .env e preencha os valores.");
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

module.exports = prisma;
