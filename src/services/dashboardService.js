// AI-IMPLEMENTED
// Indicadores reais calculados a partir dos materiais ativos e do histórico. Nada aqui é
// inventado: se o banco estiver vazio, os números são zero e as listas vêm vazias.
const prisma = require("../config/prisma");
const { getStockStatus } = require("./stockStatus");
const { listMovements } = require("./movementService");
const { dayKey, startOfDay } = require("../utils/dateUtils");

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

// Entradas e saídas por dia nos últimos "days" dias (incluindo hoje), no fuso da aplicação.
// Dias sem movimentação aparecem com zero, para o gráfico ter eixo contínuo.
async function getMovementsByPeriod(days) {
  const today = dayKey(new Date());
  const firstDay = dayKey(new Date(startOfDay(today).getTime() - (days - 1) * 86_400_000 + 12 * 3_600_000));
  const since = startOfDay(firstDay);

  const movements = await prisma.stockMovement.findMany({
    where: { createdAt: { gte: since } },
    select: { type: true, quantity: true, createdAt: true },
  });

  const buckets = new Map();
  for (let i = 0; i < days; i += 1) {
    // +12h evita erros de borda caso o fuso tenha horário de verão.
    const key = dayKey(new Date(since.getTime() + i * 86_400_000 + 12 * 3_600_000));
    buckets.set(key, { date: key, entradas: 0, saidas: 0 });
  }
  for (const m of movements) {
    const bucket = buckets.get(dayKey(m.createdAt));
    if (!bucket) continue;
    if (m.type === "ENTRADA") bucket.entradas += m.quantity;
    else bucket.saidas += m.quantity;
  }

  const series = [...buckets.values()];
  return {
    days,
    totalEntradas: series.reduce((sum, d) => sum + d.entradas, 0),
    totalSaidas: series.reduce((sum, d) => sum + d.saidas, 0),
    series,
  };
}

module.exports = { getSummary, getMovementsByPeriod };
