// Histórico geral (append-only). Todas as operações que mexem no estoque, nas solicitações ou nas
// compras registram um HistoryEvent DENTRO da mesma transação da operação. Não existe função de
// atualizar nem de apagar: é isso que preserva a rastreabilidade para auditoria.
const prisma = require("../config/prisma");
const { ValidationError } = require("../errors/AppError");
const { validatePeriod, isBlank } = require("../validators/requestValidator");

const KINDS = [
  "ENTRADA",
  "SAIDA",
  "RETIRADA_IMEDIATA",
  "SOLICITACAO",
  "CONFIRMACAO_RETIRADA",
  "CANCELAMENTO",
  "RECEBIMENTO_COMPRA",
  "AJUSTE",
  "COMPRA_SOLICITADA",
  "COMPRA_STATUS",
];

// "tx" é o cliente da transação (ou o próprio prisma).
function recordEvent(tx, data) {
  return tx.historyEvent.create({
    data: {
      kind: data.kind,
      materialId: data.materialId,
      quantity: data.quantity ?? null,
      performedBy: data.performedBy ?? null,
      collaborator: data.collaborator ?? null,
      requester: data.requester ?? null,
      location: data.location ?? null,
      note: data.note ?? null,
      requestId: data.requestId ?? null,
      purchaseId: data.purchaseId ?? null,
    },
  });
}

function toHistoryResponse(e) {
  return {
    id: e.id,
    kind: e.kind,
    quantity: e.quantity,
    performedBy: e.performedBy,
    collaborator: e.collaborator,
    requester: e.requester,
    location: e.location,
    note: e.note,
    requestId: e.requestId,
    purchaseId: e.purchaseId,
    createdAt: e.createdAt,
    material: e.material ? { id: e.material.id, name: e.material.name, unit: e.material.unit } : undefined,
  };
}

function validateHistoryFilters(query) {
  const errors = [];
  const filters = {};
  if (!isBlank(query.kind)) {
    if (!KINDS.includes(query.kind)) errors.push({ field: "kind", message: `O tipo deve ser um de: ${KINDS.join(", ")}.` });
    else filters.kind = query.kind;
  }
  if (!isBlank(query.materialId)) {
    if (!/^\d+$/.test(String(query.materialId)) || Number(query.materialId) <= 0) errors.push({ field: "materialId", message: "Material inválido." });
    else filters.materialId = Number(query.materialId);
  }
  for (const f of ["performedBy", "collaborator"]) {
    if (typeof query[f] === "string" && query[f].trim()) filters[f] = query[f].trim();
  }
  Object.assign(filters, validatePeriod(query, errors));
  const requested = Number(query.limit);
  filters.limit = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 500) : 100;
  if (errors.length > 0) throw new ValidationError(errors);
  return filters;
}

async function listHistory(filters = {}) {
  const where = {};
  if (filters.kind) where.kind = filters.kind;
  if (filters.materialId) where.materialId = filters.materialId;
  if (filters.performedBy) where.performedBy = { contains: filters.performedBy, mode: "insensitive" };
  if (filters.collaborator) where.collaborator = { contains: filters.collaborator, mode: "insensitive" };
  if (filters.from || filters.to) {
    where.createdAt = {};
    if (filters.from) where.createdAt.gte = filters.from;
    if (filters.to) where.createdAt.lte = filters.to;
  }
  if (filters.scope) Object.assign(where, filters.scope); // usado para limitar a visibilidade por perfil

  const events = await prisma.historyEvent.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: filters.limit ?? 100,
    include: { material: { select: { id: true, name: true, unit: true } } },
  });
  return events.map(toHistoryResponse);
}

module.exports = { recordEvent, listHistory, validateHistoryFilters, toHistoryResponse, KINDS };
