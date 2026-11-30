// Livro-razão do saldo (ENTRADA/SAIDA) e registro de entradas e ajustes.
const prisma = require("../config/prisma");
const { NotFoundError, ConflictError } = require("../errors/AppError");
const { recordEvent } = require("./historyService");

function toMovementResponse(movement) {
  return {
    id: movement.id,
    type: movement.type,
    quantity: movement.quantity,
    note: movement.note,
    createdAt: movement.createdAt,
    material: movement.material
      ? { id: movement.material.id, name: movement.material.name, unit: movement.material.unit }
      : undefined,
  };
}

// Lista as movimentações mais recentes (dados reais do banco).
// TEAM-TO-IMPLEMENT (TACO-009, opcional): filtros por material, tipo e período.
async function listMovements({ limit = 50 } = {}) {
  const movements = await prisma.stockMovement.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    include: { material: { select: { id: true, name: true, unit: true } } },
  });
  return movements.map(toMovementResponse);
}

// Registra uma ENTRADA de materiais ou um AJUSTE de estoque (POST /api/movements).
// Retiradas (saídas) NÃO passam por aqui: usam /api/withdrawals ou /api/requests, que exigem
// colaborador, requisitante e local de utilização.
//   - saldo e movimentação são gravados na MESMA transação;
//   - a baixa só acontece se (saldo - comprometido) cobrir a quantidade (UPDATE condicional atômico);
//   - movimentações antigas nunca são editadas nem apagadas.
async function registerMovement(data, actor) {
  const actorName = actor?.name ?? null;
  const isIncrease = data.type === "ENTRADA" || data.direction === "AUMENTAR";

  return prisma.$transaction(async (tx) => {
    const changed = isIncrease
      ? await tx.$executeRaw`
          UPDATE "Material" SET "currentQuantity" = "currentQuantity" + ${data.quantity}, "updatedAt" = NOW()
           WHERE "id" = ${data.materialId} AND "active" = true`
      : await tx.$executeRaw`
          UPDATE "Material" SET "currentQuantity" = "currentQuantity" - ${data.quantity}, "updatedAt" = NOW()
           WHERE "id" = ${data.materialId} AND "active" = true
             AND "currentQuantity" - "reservedQuantity" >= ${data.quantity}`;

    if (changed !== 1) {
      const material = await tx.material.findUnique({ where: { id: data.materialId } });
      if (!material) throw new NotFoundError("Material não encontrado.");
      if (!material.active) throw new ConflictError("O material está arquivado.");
      throw new ConflictError(
        `Quantidade indisponível para redução. Solicitado: ${data.quantity}; disponível: ${material.currentQuantity - material.reservedQuantity} ` +
          `(saldo ${material.currentQuantity}, comprometido ${material.reservedQuantity}).`,
      );
    }

    const note = data.type === "AJUSTE" ? `Ajuste (${isIncrease ? "+" : "-"}${data.quantity}): ${data.note}` : data.note;
    const movement = await tx.stockMovement.create({
      data: { materialId: data.materialId, type: isIncrease ? "ENTRADA" : "SAIDA", quantity: data.quantity, note },
      include: { material: { select: { id: true, name: true, unit: true } } },
    });
    await recordEvent(tx, {
      kind: data.type === "AJUSTE" ? "AJUSTE" : "ENTRADA",
      materialId: data.materialId,
      quantity: data.quantity,
      performedBy: actorName,
      note,
    });
    return toMovementResponse(movement);
  });
}

module.exports = { listMovements, registerMovement, toMovementResponse };
