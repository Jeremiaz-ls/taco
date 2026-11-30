const { ValidationError } = require("../errors/AppError");
const { readText, readPositiveInt, parseDateOnly, todayString, isBlank, validatePeriod } = require("./requestValidator");

const PURCHASE_STATUSES = ["SOLICITADA", "EM_ANDAMENTO", "AGUARDANDO_ENTREGA", "RECEBIDA", "CANCELADA"];

function readOptionalDate(input, field, label, errors) {
  if (isBlank(input[field])) return null;
  const parsed = parseDateOnly(String(input[field]));
  if (!parsed) {
    errors.push({ field, message: `${label} deve estar no formato AAAA-MM-DD e ser uma data válida.` });
    return null;
  }
  return parsed;
}

function validateCreatePurchase(body, now = new Date()) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];
  const materialId = readPositiveInt(input, "materialId", "O material", errors);
  const quantity = readPositiveInt(input, "quantity", "A quantidade", errors);
  const requestedBy = readText(input, "requestedBy", "O responsável pela solicitação", errors, { required: true });
  const supplier = readText(input, "supplier", "O fornecedor", errors);
  const notes = readText(input, "notes", "As observações", errors, { max: 500 });

  // Data da solicitação da compra: padrão = hoje; não pode ser futura.
  const requestedAtRaw = isBlank(input.requestedAt) ? todayString(now) : String(input.requestedAt);
  const requestedAt = parseDateOnly(requestedAtRaw);
  if (!requestedAt) errors.push({ field: "requestedAt", message: "A data da solicitação deve estar no formato AAAA-MM-DD e ser válida." });
  else if (requestedAtRaw > todayString(now)) errors.push({ field: "requestedAt", message: "A data da solicitação não pode ser futura." });

  const expectedDelivery = readOptionalDate(input, "expectedDelivery", "A previsão de entrega", errors);
  if (requestedAt && expectedDelivery && expectedDelivery < requestedAt) {
    errors.push({ field: "expectedDelivery", message: "A previsão de entrega não pode ser anterior à data da solicitação." });
  }
  if (errors.length > 0) throw new ValidationError(errors);
  return { materialId, quantity, requestedBy, supplier, expectedDelivery, requestedAt, notes };
}

// Mudança de status "simples" (RECEBIDA tem rota própria: /receive).
function validateStatusChange(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];
  const status = input.status;
  if (!PURCHASE_STATUSES.includes(status)) errors.push({ field: "status", message: `A situação deve ser uma de: ${PURCHASE_STATUSES.join(", ")}.` });
  else if (status === "RECEBIDA") errors.push({ field: "status", message: "Para marcar como recebida use o registro de recebimento (POST /api/purchases/:id/receive), que dá entrada no estoque." });
  const note = readText(input, "note", "A observação", errors, { max: 300 });
  const supplier = readText(input, "supplier", "O fornecedor", errors);
  const expectedDelivery = readOptionalDate(input, "expectedDelivery", "A previsão de entrega", errors);
  if (errors.length > 0) throw new ValidationError(errors);
  return { status, note, supplier, expectedDelivery };
}

function validateReceive(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];
  const quantity = isBlank(input.quantity) ? undefined : readPositiveInt(input, "quantity", "A quantidade recebida", errors);
  const note = readText(input, "note", "A observação", errors, { max: 300 });
  if (errors.length > 0) throw new ValidationError(errors);
  return { quantity, note };
}

function validatePurchaseFilters(query) {
  const errors = [];
  const filters = {};
  if (!isBlank(query.status)) {
    if (!PURCHASE_STATUSES.includes(query.status)) errors.push({ field: "status", message: `A situação deve ser uma de: ${PURCHASE_STATUSES.join(", ")}.` });
    else filters.status = query.status;
  }
  if (!isBlank(query.materialId)) {
    if (!/^\d+$/.test(String(query.materialId)) || Number(query.materialId) <= 0) errors.push({ field: "materialId", message: "Material inválido." });
    else filters.materialId = Number(query.materialId);
  }
  Object.assign(filters, validatePeriod(query, errors));
  if (errors.length > 0) throw new ValidationError(errors);
  return filters;
}

module.exports = { validateCreatePurchase, validateStatusChange, validateReceive, validatePurchaseFilters, PURCHASE_STATUSES };
