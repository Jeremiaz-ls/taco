// AI-IMPLEMENTED
// SEED DE DESENVOLVIMENTO — dados de DEMONSTRAÇÃO (fictícios). NUNCA para produção.
// Proteções: recusa rodar com NODE_ENV=production, com banco cujo nome indique produção e com
// servidor remoto (ver prisma/seed-guard.js). Produção não tem seed de materiais: o único dado
// necessário lá é o administrador inicial (npm run ensure-admin), que não é fictício.
//
// Dados de DEMONSTRAÇÃO (fictícios) para você ver o sistema funcionando.
// - É seguro rodar mais de uma vez: se já existirem materiais, o seed não faz nada.
// - Cada material com saldo inicial ganha uma ENTRADA "Saldo inicial (demonstração)" no
//   histórico, para que o saldo sempre seja explicável pelas movimentações.
require("dotenv").config();
const { assertSafeToSeed } = require("./seed-guard");

// Antes de abrir qualquer conexão com o banco.
try {
  assertSafeToSeed();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const categories = ["Cabos e Conectores", "Rede", "Periféricos", "Armazenamento", "Energia", "Organização"];

// [nome, categoria, saldo, mínimo, unidade, descrição]
const materials = [
  ["Cabo de rede Cat6 UTP", "Cabos e Conectores", 150, 100, "METRO", "Cabo UTP Cat6 vendido a metro"],
  ["Cabo HDMI 2 m", "Cabos e Conectores", 9, 5, "UNIDADE", null],
  ["Conector RJ45 Cat6", "Cabos e Conectores", 4, 5, "PACOTE", "Pacote com 100 conectores"],
  ["Patch cord Cat6 1,5 m", "Rede", 18, 10, "UNIDADE", null],
  ["Switch 8 portas gigabit", "Rede", 2, 1, "UNIDADE", "Reserva para troca rápida"],
  ["Mouse USB óptico", "Periféricos", 12, 5, "UNIDADE", null],
  ["Teclado USB ABNT2", "Periféricos", 0, 3, "UNIDADE", null],
  ["Pen drive 32 GB", "Armazenamento", 25, 10, "UNIDADE", null],
  ["HD externo 1 TB", "Armazenamento", 3, 3, "UNIDADE", null],
  ["Filtro de linha 6 tomadas", "Energia", 7, 4, "UNIDADE", null],
  ["Fita velcro para organização de cabos", "Organização", 6, 2, "ROLO", null],
  ["Abraçadeira de nylon 20 cm", "Organização", 2, 4, "PACOTE", "Pacote com 100 unidades"],
];

async function main() {
  const existing = await prisma.material.count();
  if (existing > 0) {
    console.log(`Seed ignorado: já existem ${existing} materiais no banco.`);
    return;
  }

  const byName = {};
  for (const name of categories) {
    const category = await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
    byName[name] = category.id;
  }

  for (const [name, category, qty, min, unit, description] of materials) {
    await prisma.material.create({
      data: {
        name,
        categoryId: byName[category],
        currentQuantity: qty,
        minimumQuantity: min,
        unit,
        description,
        movements:
          qty > 0 ? { create: { type: "ENTRADA", quantity: qty, note: "Saldo inicial (demonstração)" } } : undefined,
        history:
          qty > 0 ? { create: { kind: "ENTRADA", quantity: qty, performedBy: "Seed", note: "Saldo inicial (demonstração)" } } : undefined,
      },
    });
  }
  console.log(`Seed concluído: ${categories.length} categorias e ${materials.length} materiais.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
