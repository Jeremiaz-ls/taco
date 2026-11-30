// Cria (ou redefine a senha d)o primeiro administrador. Uso:
//   npm run create-admin -- "Nome Completo" email@empresa.com "SenhaForte123"
// A senha vai só como argumento do comando e é gravada apenas como hash.
require("dotenv").config();
const prisma = require("../src/config/prisma");
const { hashPassword, MIN_LENGTH } = require("../src/services/passwordService");

async function main() {
  const [name, rawEmail, password] = process.argv.slice(2);
  if (!name || !rawEmail || !password) {
    console.error('Uso: npm run create-admin -- "Nome" email@empresa.com "Senha"');
    process.exit(1);
  }
  if (password.length < MIN_LENGTH) {
    console.error(`A senha deve ter ao menos ${MIN_LENGTH} caracteres.`);
    process.exit(1);
  }
  const email = rawEmail.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: "ADMIN", active: true },
    create: { name, email, passwordHash, role: "ADMIN" },
  });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  console.log(`Administrador pronto: ${user.name} <${user.email}>`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
