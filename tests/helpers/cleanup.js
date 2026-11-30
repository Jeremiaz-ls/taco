// Limpeza dos dados criados pelos testes (banco "taco_test", separado do de desenvolvimento).
// A ordem respeita as chaves estrangeiras (onDelete: Restrict).
async function cleanupByPrefix(prisma, prefix) {
  const byMaterial = { material: { name: { startsWith: prefix } } };
  await prisma.purchaseStatusLog.deleteMany({ where: { purchase: byMaterial } });
  await prisma.historyEvent.deleteMany({ where: byMaterial });
  await prisma.purchase.deleteMany({ where: byMaterial });
  await prisma.materialRequest.deleteMany({ where: byMaterial });
  await prisma.stockMovement.deleteMany({ where: byMaterial });
  await prisma.material.deleteMany({ where: { name: { startsWith: prefix } } });
  await prisma.category.deleteMany({ where: { name: { startsWith: prefix } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: prefix.toLowerCase() } } }); // sessões saem em cascata
}
module.exports = { cleanupByPrefix };
