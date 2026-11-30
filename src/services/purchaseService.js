// Acompanhamento de compras. A entrada no estoque só acontece em receivePurchase(), uma única vez:
// a transição para RECEBIDA é uma "trava" (UPDATE condicional) feita na mesma transação da entrada.
const prisma = require("../config/prisma");
const { NotFoundError, ConflictError } = require("../errors/AppError");
const { recordEvent } = require("./historyService");

const FINAL = ["RECEBIDA", "CANCELADA"];
// Fluxo permitido (avanços e cancelamento; não volta etapa).
const TRANSITIONS = {
  SOLICITADA: ["EM_ANDAMENTO", "AGUARDANDO_ENTREGA", "CANCELADA"],
  EM_ANDAMENTO: ["AGUARDANDO_ENTREGA", "CANCELADA"],
  AGUARDANDO_ENTREGA: ["CANCELADA"],
};
const INCLUDE_MATERIAL = { material: { select: { id: true, name: true, unit: true } } };
const DAY_MS = 86_400_000;

const dateOnly = (d) => (d ? d.toISOString().slice(0, 10) : null);

// Dias entre duas datas de calendário (ignora horário). "start" vem de coluna DATE (UTC);
// "end" é o instante de referência, lido no calendário LOCAL do servidor.
function daysBetween(start, end) {
  const a = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const b = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.max(0, Math.round((b - a) / DAY_MS));
}

// Compras abertas contam até hoje; recebidas/canceladas congelam na data do encerramento.
function elapsedDays(purchase, now = new Date()) {
  const end = FINAL.includes(purchase.status) && purchase.closedAt ? purchase.closedAt : now;
  return daysBetween(purchase.requestedAt, end);
}

function toPurchaseResponse(p, now = new Date()) {
  return {
    id: p.id,
    materialId: p.materialId,
    material: p.material ? { id: p.material.id, name: p.material.name, unit: p.material.unit } : undefined,
    quantity: p.quantity,
    requestedAt: dateOnly(p.requestedAt),
    requestedBy: p.requestedBy,
    supplier: p.supplier,
    expectedDelivery: dateOnly(p.expectedDelivery),
    status: p.status,
    notes: p.notes,
    elapsedDays: elapsedDays(p, now),
    receivedAt: p.receivedAt,
    receivedQuantity: p.receivedQuantity,
    receivedBy: p.receivedBy,
    statusLog: p.statusLog?.map((l) => ({ id: l.id, fromStatus: l.fromStatus, toStatus: l.toStatus, changedBy: l.changedBy, note: l.note, createdAt: l.createdAt })),
    createdAt: p.createdAt,
  };
}

async function createPurchase(input, actor) {
  const actorName = actor?.name ?? null;
  const material = await prisma.material.findUnique({ where: { id: input.materialId } });
  if (!material) throw new NotFoundError("Material não encontrado.");
  if (!material.active) throw new ConflictError("O material está arquivado.");

  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.create({
      data: { ...input, status: "SOLICITADA", statusLog: { create: { fromStatus: null, toStatus: "SOLICITADA", changedBy: actorName, note: "Compra solicitada" } } },
      include: { ...INCLUDE_MATERIAL, statusLog: true },
    });
    await recordEvent(tx, {
      kind: "COMPRA_SOLICITADA", materialId: input.materialId, quantity: input.quantity,
      performedBy: actorName, requester: input.requestedBy, note: input.supplier ? `Fornecedor: ${input.supplier}` : null, purchaseId: purchase.id,
    });
    return toPurchaseResponse(purchase);
  });
}

async function changeStatus(id, { status, note, supplier, expectedDelivery }, actor) {
  const actorName = actor?.name ?? null;
  return prisma.$transaction(async (tx) => {
    const current = await tx.purchase.findUnique({ where: { id } });
    if (!current) throw new NotFoundError("Compra não encontrada.");
    if (!(TRANSITIONS[current.status] ?? []).includes(status)) {
      throw new ConflictError(`Não é possível mudar a compra de ${current.status} para ${status}.`);
    }
    // Trava: só altera se o status ainda for o que lemos (outra requisição pode ter mudado antes).
    const data = { status, ...(supplier ? { supplier } : {}), ...(expectedDelivery ? { expectedDelivery } : {}) };
    if (status === "CANCELADA") data.closedAt = new Date();
    const claimed = await tx.purchase.updateMany({ where: { id, status: current.status }, data });
    if (claimed.count !== 1) throw new ConflictError("A compra foi alterada por outra operação. Recarregue e tente novamente.");

    await tx.purchaseStatusLog.create({ data: { purchaseId: id, fromStatus: current.status, toStatus: status, changedBy: actorName, note } });
    await recordEvent(tx, {
      kind: "COMPRA_STATUS", materialId: current.materialId, quantity: current.quantity, performedBy: actorName,
      note: `${current.status} → ${status}${note ? `: ${note}` : ""}`, purchaseId: id,
    });
    const updated = await tx.purchase.findUnique({ where: { id }, include: { ...INCLUDE_MATERIAL, statusLog: { orderBy: { id: "asc" } } } });
    return toPurchaseResponse(updated);
  });
}

// Recebimento: marca RECEBIDA e dá a ENTRADA no estoque na mesma transação.
async function receivePurchase(id, { quantity, note } = {}, actor) {
  const actorName = actor?.name ?? null;
  return prisma.$transaction(async (tx) => {
    const current = await tx.purchase.findUnique({ where: { id } });
    if (!current) throw new NotFoundError("Compra não encontrada.");
    const received = quantity ?? current.quantity;

    const now = new Date();
    const claimed = await tx.purchase.updateMany({
      where: { id, status: { in: ["SOLICITADA", "EM_ANDAMENTO", "AGUARDANDO_ENTREGA"] } },
      data: { status: "RECEBIDA", receivedAt: now, closedAt: now, receivedQuantity: received, receivedBy: actorName },
    });
    if (claimed.count !== 1) throw new ConflictError("Esta compra já foi recebida ou cancelada; a entrada no estoque não pode ser repetida.");

    const changed = await tx.$executeRaw`
      UPDATE "Material" SET "currentQuantity" = "currentQuantity" + ${received}, "updatedAt" = NOW()
       WHERE "id" = ${current.materialId} AND "active" = true`;
    if (changed !== 1) throw new ConflictError("O material da compra está arquivado ou não existe mais.");

    await tx.stockMovement.create({ data: { materialId: current.materialId, type: "ENTRADA", quantity: received, note: `Recebimento da compra #${id}` } });
    await tx.purchaseStatusLog.create({ data: { purchaseId: id, fromStatus: current.status, toStatus: "RECEBIDA", changedBy: actorName, note } });
    await recordEvent(tx, {
      kind: "RECEBIMENTO_COMPRA", materialId: current.materialId, quantity: received, performedBy: actorName,
      note: note ?? `Recebimento da compra #${id}`, purchaseId: id,
    });
    const updated = await tx.purchase.findUnique({ where: { id }, include: { ...INCLUDE_MATERIAL, statusLog: { orderBy: { id: "asc" } } } });
    return toPurchaseResponse(updated);
  });
}

async function getPurchaseById(id) {
  const p = await prisma.purchase.findUnique({ where: { id }, include: { ...INCLUDE_MATERIAL, statusLog: { orderBy: { id: "asc" } } } });
  if (!p) throw new NotFoundError("Compra não encontrada.");
  return toPurchaseResponse(p);
}

async function listPurchases(filters = {}) {
  const where = {};
  if (filters.status) where.status = filters.status;
  if (filters.materialId) where.materialId = filters.materialId;
  if (filters.from || filters.to) {
    where.requestedAt = {};
    if (filters.from) where.requestedAt.gte = new Date(Date.UTC(filters.from.getFullYear(), filters.from.getMonth(), filters.from.getDate()));
    if (filters.to) where.requestedAt.lte = new Date(Date.UTC(filters.to.getFullYear(), filters.to.getMonth(), filters.to.getDate()));
  }
  const rows = await prisma.purchase.findMany({ where, orderBy: [{ requestedAt: "asc" }, { id: "asc" }], take: 300, include: INCLUDE_MATERIAL });
  return rows.map((p) => toPurchaseResponse(p));
}

module.exports = { createPurchase, changeStatus, receivePurchase, getPurchaseById, listPurchases, daysBetween, elapsedDays, toPurchaseResponse };
