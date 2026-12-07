// Livro-razão do saldo (ENTRADA/SAIDA) e registro de movimentações: entrada, saída e ajuste.
// TEAM-TO-REVIEW: leia com atenção registerMovement — é a regra mais importante do sistema.
const prisma = require("../config/prisma");
const { AppError, NotFoundError, ValidationError } = require("../errors/AppError");
const { startOfDay, startOfNextDay } = require("../utils/dateUtils");
const { toMaterialResponse } = require("./materialService");
const { recordEvent } = require("./historyService");

const MAX_BALANCE = 1_000_000_000;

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

// Histórico do saldo (mais recentes primeiro). Filtros: materialId, type, from e to (datas
// AAAA-MM-DD, inclusivas, no fuso da aplicação) e limit.
async function listMovements({ materialId, type, from, to, limit = 50 } = {}) {
  const where = {};
  if (materialId) where.materialId = materialId;
  if (type) where.type = type;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = startOfDay(from);
    if (to) where.createdAt.lt = startOfNextDay(to);
  }

  const movements = await prisma.stockMovement.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    include: { material: { select: { id: true, name: true, unit: true } } },
  });
  return movements.map(toMovementResponse);
}

// Registra uma ENTRADA, uma SAIDA ou um AJUSTE (aumentar/diminuir) de estoque.
//
// Garantias:
//  1. Saldo, movimentação e histórico geral mudam JUNTOS, dentro de uma única transação: se qualquer
//     passo falhar, nada é gravado.
//  2. O saldo nunca fica negativo nem passa do limite, e a saída nunca invade a quantidade
//     COMPROMETIDA por solicitações pendentes. A checagem está NA PRÓPRIA atualização (UPDATE
//     condicional): o PostgreSQL trava a linha, então duas saídas simultâneas são executadas uma
//     depois da outra e a segunda reavalia o saldo já atualizado. Não existe o padrão "ler o saldo,
//     conferir no JavaScript, depois gravar", que permitiria condição de corrida.
//  3. Material arquivado ou inexistente não aceita movimentação.
//  4. Falha de validação não altera o estoque.
async function registerMovement({ materialId, type, quantity, note, direction }, actor) {
  const increases = type === "ENTRADA" || (type === "AJUSTE" && direction === "AUMENTAR");

  return prisma.$transaction(async (tx) => {
    const changed = increases
      ? await tx.$executeRaw`
          UPDATE "Material" SET "currentQuantity" = "currentQuantity" + ${quantity}, "updatedAt" = NOW()
           WHERE "id" = ${materialId} AND "active" = true AND "currentQuantity" <= ${MAX_BALANCE - quantity}`
      : await tx.$executeRaw`
          UPDATE "Material" SET "currentQuantity" = "currentQuantity" - ${quantity}, "updatedAt" = NOW()
           WHERE "id" = ${materialId} AND "active" = true AND "currentQuantity" - "reservedQuantity" >= ${quantity}`;

    if (changed !== 1) {
      // Nada foi alterado: descobrir o motivo para devolver uma mensagem útil.
      const material = await tx.material.findUnique({ where: { id: materialId } });
      if (!material) throw new NotFoundError("Material não encontrado.");
      if (!material.active) throw new AppError("Material arquivado não aceita movimentações.", 409);
      if (!increases) {
        const available = material.currentQuantity - material.reservedQuantity;
        const reserved = material.reservedQuantity > 0 ? ` (${material.reservedQuantity} estão comprometidos em solicitações pendentes)` : "";
        throw new ValidationError(
          [{ field: "quantity", message: `Saldo insuficiente: há ${available} disponível${reserved} e a saída pedida é de ${quantity}.` }],
          "Saldo insuficiente para esta saída.",
        );
      }
      throw new ValidationError([{ field: "quantity", message: "A entrada ultrapassaria o saldo máximo permitido." }]);
    }

    const label = type === "AJUSTE" ? `Ajuste (${increases ? "+" : "-"}${quantity}): ${note}` : note;
    const movement = await tx.stockMovement.create({
      data: { materialId, type: increases ? "ENTRADA" : "SAIDA", quantity, note: label },
      include: { material: { select: { id: true, name: true, unit: true } } },
    });
    await recordEvent(tx, {
      kind: type, // ENTRADA | SAIDA | AJUSTE
      materialId,
      quantity,
      performedBy: actor?.name ?? null,
      note: label,
    });
    const material = await tx.material.findUnique({ where: { id: materialId }, include: { category: true } });

    return { movement: toMovementResponse(movement), material: toMaterialResponse(material) };
  });
}

module.exports = { listMovements, registerMovement, toMovementResponse };
