// Garante que exista um administrador para o primeiro acesso. Chamado automaticamente por
// scripts/start.js (e pode ser rodado à mão:  npm run ensure-admin).
//
//  * Só cria quando NÃO existe nenhum administrador. Se já existe, não mexe em nada
//    (nunca redefine a senha de quem já usa o sistema).
//  * A senha inicial vem de ADMIN_INITIAL_PASSWORD no .env, é gravada apenas como hash scrypt
//    e o usuário nasce com troca de senha OBRIGATÓRIA (o backend bloqueia todo o resto até trocar).
//  * Depois da primeira troca, o valor no .env não vale mais; apague-o do .env.
//
// Linhas LOGIN_INICIAL=... são lidas pelo start.js para mostrar o primeiro acesso ao usuário.
require("dotenv").config();
const prisma = require("../src/config/prisma");
const { hashPassword, passwordProblem } = require("../src/services/passwordService");

async function main() {
  const existing = await prisma.user.count({ where: { role: "ADMIN" } });
  if (existing > 0) {
    console.log("Administrador já cadastrado (nenhuma alteração feita).");
    return;
  }

  const email = (process.env.ADMIN_EMAIL || "admin@taco.local").trim().toLowerCase();
  const name = (process.env.ADMIN_NAME || "Administrador").trim();
  const password = process.env.ADMIN_INITIAL_PASSWORD || "";

  if (!password || password.startsWith("troque_")) {
    console.error("Defina ADMIN_INITIAL_PASSWORD no arquivo .env (use uma senha forte; ela será trocada no primeiro acesso).");
    process.exit(1);
  }
  const problem = passwordProblem(password);
  if (problem) {
    console.error(`ADMIN_INITIAL_PASSWORD recusada: ${problem}`);
    process.exit(1);
  }

  await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN", active: true, name, passwordHash: await hashPassword(password), mustChangePassword: true },
    create: { name, email, role: "ADMIN", passwordHash: await hashPassword(password), mustChangePassword: true },
  });
  console.log("Administrador criado (troca de senha obrigatória no primeiro acesso).");
  console.log(`LOGIN_INICIAL=e-mail ${email} · senha inicial ${password}`);
}

main()
  .catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
