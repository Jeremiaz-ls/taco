// AI-IMPLEMENTED
// Indicadores reais calculados a partir dos materiais ativos. Nada aqui é inventado:
// se o banco estiver vazio, os números são zero e as listas vêm vazias.
const prisma = require("../config/prisma");
const { getStockStatus } = require("./stockStatus");
const { listMovements } = require("./movementService");

async function getSummary() {
  const materials = await prisma.material.findMany({
    where: { active: true },
    include: { category: true },
    orderBy: { name: "asc" },
  });

  let lowStock = 0;
  let outOfStock = 0;
  const byCategory = new Map();
  const attentionItems = [];

  for (const m of materials) {
    const status = getStockStatus(m.currentQuantity, m.minimumQuantity);
    if (status === "LOW") lowStock += 1;
    if (status === "OUT") outOfStock += 1;
    if (status !== "OK") {
      attentionItems.push({
        id: m.id,
        name: m.name,
        category: m.category.name,
        unit: m.unit,
        currentQuantity: m.currentQuantity,
        minimumQuantity: m.minimumQuantity,
        stockStatus: status,
      });
    }
    byCategory.set(m.category.name, (byCategory.get(m.category.name) || 0) + 1);
  }

  // Zerados primeiro, depois os de estoque baixo.
  attentionItems.sort((a, b) => (a.stockStatus === b.stockStatus ? 0 : a.stockStatus === "OUT" ? -1 : 1));

  return {
    totalMaterials: materials.length,
    lowStock,
    outOfStock,
    materialsByCategory: [...byCategory.entries()]
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category)),
    attentionItems: attentionItems.slice(0, 8),
    recentMovements: await listMovements({ limit: 5 }),
  };
}

module.exports = { getSummary };
