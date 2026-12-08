// Cria (ou redefine a senha d)o administrador (recuperação manual). Uso:
//   npm run create-admin -- "Nome Completo" email@empresa.com "SenhaForte123"
// A senha vai só como argumento do comando e é gravada apenas como hash.
require("dotenv").config();
const prisma = require("../src/config/prisma");
const { hashPassword, passwordProblem } = require("../src/services/passwordService");

async function main() {
  const [name, rawEmail, password] = process.argv.slice(2);
  if (!name || !rawEmail || !password) {
    console.error('Uso: npm run create-admin -- "Nome" email@empresa.com "Senha"');
    process.exit(1);
  }
  const problem = passwordProblem(password);
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  const email = rawEmail.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const user = await prisma.user.upsert({
    where: { email },
    // Senha passada na linha de comando fica no histórico do terminal: por isso a troca é obrigatória.
    update: { name, passwordHash, role: "ADMIN", active: true, mustChangePassword: true },
    create: { name, email, passwordHash, role: "ADMIN", mustChangePassword: true },
  });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  console.log(`Administrador pronto: ${user.name} <${user.email}>`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
