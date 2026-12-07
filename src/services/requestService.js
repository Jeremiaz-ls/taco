// Retiradas e solicitações de materiais.
//
// Modelo de estoque (por material):
//   currentQuantity  = saldo FÍSICO na prateleira
//   reservedQuantity = quantidade COMPROMETIDA por solicitações PENDENTES
//   disponível       = currentQuantity - reservedQuantity
//
// Concorrência: toda mudança de saldo é um UPDATE condicional (atômico) dentro de uma transação.
// A condição ("... WHERE current - reserved >= q") é avaliada pelo PostgreSQL com a linha
// travada, então duas solicitações simultâneas nunca comprometem a mesma quantidade. Além disso,
// o CHECK "reserved <= current" na migration é a última barreira, mesmo que o código falhe.
const prisma = require("../config/prisma");
const { NotFoundError, ConflictError } = require("../errors/AppError");
const { recordEvent } = require("./historyService");
const { locationLabel } = require("./locations");

const INCLUDE_MATERIAL = { material: { select: { id: true, name: true, unit: true } } };

function toRequestResponse(r) {
  return {
    id: r.id,
    materialId: r.materialId,
    material: r.material ? { id: r.material.id, name: r.material.name, unit: r.material.unit } : undefined,
    quantity: r.quantity,
    status: r.status,
    mode: r.mode,
    collaborator: r.collaborator,
    requester: r.requester,
    location: r.location,
    locationOther: r.locationOther,
    locationLabel: locationLabel(r.location, r.locationOther),
    notes: r.notes,
    requestedAt: r.requestedAt,
    expectedDate: r.expectedDate ? r.expectedDate.toISOString().slice(0, 10) : null,
    withdrawnAt: r.withdrawnAt,
    cancelledAt: r.cancelledAt,
    cancelReason: r.cancelReason,
    createdById: r.createdById,
    createdByName: r.createdByName,
    confirmedByName: r.confirmedByName,
    cancelledByName: r.cancelledByName,
    createdAt: r.createdAt,
  };
}

// Diagnostica por que um UPDATE condicional não alterou nenhuma linha.
async function explainStockFailure(tx, materialId, quantity) {
  const material = await tx.material.findUnique({ where: { id: materialId } });
  if (!material) throw new NotFoundError("Material não encontrado.");
  if (!material.active) throw new ConflictError("O material está arquivado e não pode ser solicitado.");
  const available = material.currentQuantity - material.reservedQuantity;
  throw new ConflictError(
    `Quantidade indisponível. Solicitado: ${quantity}; disponível: ${available} ` +
      `(saldo ${material.currentQuantity}, já comprometido ${material.reservedQuantity}).`,
  );
}

// Cria uma solicitação ANTECIPADA (PENDENTE, só compromete) ou uma retirada IMEDIATA (baixa na hora).
async function createRequest(input, actor) {
  const actorName = actor?.name ?? null;
  const label = locationLabel(input.location, input.locationOther);

  return prisma.$transaction(async (tx) => {
    let request;

    if (input.mode === "IMEDIATA") {
      const changed = await tx.$executeRaw`
        UPDATE "Material"
           SET "currentQuantity" = "currentQuantity" - ${input.quantity}, "updatedAt" = NOW()
         WHERE "id" = ${input.materialId} AND "active" = true
           AND "currentQuantity" - "reservedQuantity" >= ${input.quantity}`;
      if (changed !== 1) await explainStockFailure(tx, input.materialId, input.quantity);

      request = await tx.materialRequest.create({
        data: {
          materialId: input.materialId,
          quantity: input.quantity,
          status: "CONCLUIDA",
          mode: "IMEDIATA",
          collaborator: input.collaborator,
          requester: input.requester,
          location: input.location,
          locationOther: input.locationOther,
          notes: input.notes,
          withdrawnAt: new Date(),
          createdById: actor?.id ?? null,
          createdByName: actorName,
          confirmedByName: actorName,
        },
        include: INCLUDE_MATERIAL,
      });
      await tx.stockMovement.create({
        data: { materialId: input.materialId, type: "SAIDA", quantity: input.quantity, note: `Retirada imediata #${request.id} — ${label}` },
      });
      await recordEvent(tx, {
        kind: "RETIRADA_IMEDIATA", materialId: input.materialId, quantity: input.quantity, performedBy: actorName,
        collaborator: input.collaborator, requester: input.requester, location: label, note: input.notes, requestId: request.id,
      });
    } else {
      const changed = await tx.$executeRaw`
        UPDATE "Material"
           SET "reservedQuantity" = "reservedQuantity" + ${input.quantity}, "updatedAt" = NOW()
         WHERE "id" = ${input.materialId} AND "active" = true
           AND "currentQuantity" - "reservedQuantity" >= ${input.quantity}`;
      if (changed !== 1) await explainStockFailure(tx, input.materialId, input.quantity);

      request = await tx.materialRequest.create({
        data: {
          materialId: input.materialId,
          quantity: input.quantity,
          status: "PENDENTE",
          mode: "ANTECIPADA",
          collaborator: input.collaborator,
          requester: input.requester,
          location: input.location,
          locationOther: input.locationOther,
          notes: input.notes,
          expectedDate: input.expectedDate,
          createdById: actor?.id ?? null,
          createdByName: actorName,
        },
        include: INCLUDE_MATERIAL,
      });
      await recordEvent(tx, {
        kind: "SOLICITACAO", materialId: input.materialId, quantity: input.quantity, performedBy: actorName,
        collaborator: input.collaborator, requester: input.requester, location: label, note: input.notes, requestId: request.id,
      });
    }
    return toRequestResponse(request);
  });
}

// Confirma a entrega de uma solicitação PENDENTE: baixa o saldo físico e libera o comprometido.
async function confirmRequest(id, actor) {
  const actorName = actor?.name ?? null;
  return prisma.$transaction(async (tx) => {
    // Trava anti-duplicidade: só UMA chamada consegue mudar PENDENTE -> CONCLUIDA.
    const claimed = await tx.materialRequest.updateMany({
      where: { id, status: "PENDENTE" },
      data: { status: "CONCLUIDA", withdrawnAt: new Date(), confirmedByName: actorName },
    });
    if (claimed.count !== 1) {
      const existing = await tx.materialRequest.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError("Solicitação não encontrada.");
      throw new ConflictError(`Esta solicitação já está ${existing.status === "CONCLUIDA" ? "concluída" : "cancelada"} e não pode ser confirmada.`);
    }

    const request = await tx.materialRequest.findUnique({ where: { id }, include: INCLUDE_MATERIAL });
    const changed = await tx.$executeRaw`
      UPDATE "Material"
         SET "currentQuantity" = "currentQuantity" - ${request.quantity},
             "reservedQuantity" = "reservedQuantity" - ${request.quantity},
             "updatedAt" = NOW()
       WHERE "id" = ${request.materialId}
         AND "reservedQuantity" >= ${request.quantity}
         AND "currentQuantity" >= ${request.quantity}`;
    // Se falhar, o erro desfaz também a mudança de status acima (mesma transação).
    if (changed !== 1) throw new ConflictError("Inconsistência de estoque: o saldo físico ou o comprometido não cobre esta solicitação.");

    const label = locationLabel(request.location, request.locationOther);
    await tx.stockMovement.create({
      data: { materialId: request.materialId, type: "SAIDA", quantity: request.quantity, note: `Retirada confirmada #${request.id} — ${label}` },
    });
    await recordEvent(tx, {
      kind: "CONFIRMACAO_RETIRADA", materialId: request.materialId, quantity: request.quantity, performedBy: actorName,
      collaborator: request.collaborator, requester: request.requester, location: label, note: request.notes, requestId: request.id,
    });
    return toRequestResponse(request);
  });
}

// Cancela uma solicitação PENDENTE e libera a quantidade comprometida (o saldo físico não muda).
async function cancelRequest(id, { reason } = {}, actor) {
  const actorName = actor?.name ?? null;
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.materialRequest.updateMany({
      where: { id, status: "PENDENTE" },
      data: { status: "CANCELADA", cancelledAt: new Date(), cancelledByName: actorName, cancelReason: reason ?? null },
    });
    if (claimed.count !== 1) {
      const existing = await tx.materialRequest.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError("Solicitação não encontrada.");
      throw new ConflictError("Somente solicitações pendentes podem ser canceladas.");
    }

    const request = await tx.materialRequest.findUnique({ where: { id }, include: INCLUDE_MATERIAL });
    const changed = await tx.$executeRaw`
      UPDATE "Material"
         SET "reservedQuantity" = "reservedQuantity" - ${request.quantity}, "updatedAt" = NOW()
       WHERE "id" = ${request.materialId} AND "reservedQuantity" >= ${request.quantity}`;
    if (changed !== 1) throw new ConflictError("Inconsistência de estoque: a quantidade comprometida é menor que a da solicitação.");

    await recordEvent(tx, {
      kind: "CANCELAMENTO", materialId: request.materialId, quantity: request.quantity, performedBy: actorName,
      collaborator: request.collaborator, requester: request.requester,
      location: locationLabel(request.location, request.locationOther), note: reason ?? null, requestId: request.id,
    });
    return toRequestResponse(request);
  });
}

async function getRequestById(id) {
  const request = await prisma.materialRequest.findUnique({ where: { id }, include: INCLUDE_MATERIAL });
  if (!request) throw new NotFoundError("Solicitação não encontrada.");
  return toRequestResponse(request);
}

async function listRequests(filters = {}) {
  const where = {};
  if (filters.status) where.status = filters.status;
  if (filters.materialId) where.materialId = filters.materialId;
  if (filters.location) where.location = filters.location;
  if (filters.collaborator) where.collaborator = { contains: filters.collaborator, mode: "insensitive" };
  if (filters.from || filters.to) {
    where.requestedAt = {};
    if (filters.from) where.requestedAt.gte = filters.from;
    if (filters.to) where.requestedAt.lte = filters.to;
  }
  if (filters.scope) Object.assign(where, filters.scope); // visibilidade por perfil (etapa de login)

  const rows = await prisma.materialRequest.findMany({
    where,
    orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
    take: 300,
    include: INCLUDE_MATERIAL,
  });
  return rows.map(toRequestResponse);
}

module.exports = { createRequest, confirmRequest, cancelRequest, getRequestById, listRequests, toRequestResponse };
