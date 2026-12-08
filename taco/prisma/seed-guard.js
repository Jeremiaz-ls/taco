// Proteção contra rodar o seed de DEMONSTRAÇÃO onde não deve (principalmente em produção).
// Chamada no começo de prisma/seed.dev.js. Não há variável que "libere" produção: para semear um
// banco remoto de desenvolvimento/homologação, é preciso declarar SEED_ALLOW_REMOTE=true.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "db", "host.docker.internal"]);

function assertSafeToSeed(env = process.env) {
  const problems = [];

  if ((env.NODE_ENV || "").toLowerCase() === "production") {
    problems.push("NODE_ENV=production");
  }

  let url;
  try {
    url = new URL(env.DATABASE_URL || "");
  } catch {
    problems.push("DATABASE_URL ausente ou inválida");
  }
  if (url) {
    const dbName = decodeURIComponent(url.pathname.replace(/^\//, ""));
    if (/prod/i.test(dbName)) problems.push(`o nome do banco ("${dbName}") indica produção`);
    const host = url.hostname.toLowerCase();
    if (!LOCAL_HOSTS.has(host) && env.SEED_ALLOW_REMOTE !== "true") {
      problems.push(`o servidor de banco "${host}" não é local (defina SEED_ALLOW_REMOTE=true só se for um banco de desenvolvimento)`);
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `Seed de demonstração RECUSADO: ${problems.join("; ")}. ` +
        "Ele cria materiais fictícios e só pode rodar em desenvolvimento local. " +
        "Em produção o único dado inicial é o administrador (npm run ensure-admin).",
    );
  }
}

module.exports = { assertSafeToSeed };
