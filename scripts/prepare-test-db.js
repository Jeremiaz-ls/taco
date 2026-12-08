// AI-IMPLEMENTED
// Executado automaticamente antes de "npm test" (script "pretest").
// 1) Cria o banco "taco_test" no mesmo servidor do DATABASE_URL, se ainda não existir;
// 2) aplica as migrations nele.
// Assim os testes NUNCA tocam nos dados do banco de desenvolvimento.
require("dotenv").config();
const { Client } = require("pg");
const { spawnSync } = require("node:child_process");

const TEST_DB = "taco_test";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL não definida. Crie o arquivo .env a partir de .env.example.");
  }
  const adminUrl = new URL(process.env.DATABASE_URL);
  adminUrl.pathname = "/postgres";
  adminUrl.search = "";
  const testUrl = new URL(process.env.DATABASE_URL);
  testUrl.pathname = `/${TEST_DB}`;

  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  const found = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [TEST_DB]);
  if (found.rowCount === 0) {
    await client.query(`CREATE DATABASE ${TEST_DB}`);
    console.log(`Banco de testes "${TEST_DB}" criado.`);
  }
  await client.end();

  const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

main().catch((error) => {
  console.error("Falha ao preparar o banco de testes:", error.message);
  console.error("Confira se o PostgreSQL está no ar (npm run db:up) e se o .env está correto.");
  process.exit(1);
});
