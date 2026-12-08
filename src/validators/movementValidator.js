// AI-IMPLEMENTED
// Validação de movimentações de estoque (corpo do POST e filtros do histórico).
const { ValidationError } = require("../errors/AppError");
const { isValidDateString } = require("../utils/dateUtils");

const TYPES = ["ENTRADA", "SAIDA"]; // filtros do histórico
const CREATE_TYPES = ["ENTRADA", "SAIDA", "AJUSTE"];
const DIRECTIONS = ["AUMENTAR", "DIMINUIR"];
const MAX_QUANTITY = 1_000_000;

const isBlank = (value) => value === undefined || value === null || value === "";

function toInt(raw) {
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && /^-?\d+$/.test(raw.trim())) return Number(raw.trim());
  return NaN;
}

function validateCreateMovement(body) {
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const errors = [];

  const materialId = toInt(input.materialId);
  if (!Number.isInteger(materialId) || materialId <= 0 || materialId > 2_147_483_647) {
    errors.push({ field: "materialId", message: "Selecione um material válido." });
  }

  if (!CREATE_TYPES.includes(input.type)) {
    errors.push({ field: "type", message: "O tipo deve ser ENTRADA, SAIDA ou AJUSTE." });
  }

  // Ajuste de estoque: precisa dizer se aumenta ou diminui o saldo e por quê (auditoria).
  let direction;
  if (input.type === "AJUSTE") {
    if (!DIRECTIONS.includes(input.direction)) errors.push({ field: "direction", message: "Informe se o ajuste deve AUMENTAR ou DIMINUIR o saldo." });
    else direction = input.direction;
  }

  const quantity = toInt(input.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    errors.push({ field: "quantity", message: "A quantidade deve ser um número inteiro maior que zero." });
  } else if (quantity > MAX_QUANTITY) {
    errors.push({ field: "quantity", message: "A quantidade de uma movimentação não pode passar de 1.000.000." });
  }

  let note = null;
  if (!isBlank(input.note)) {
    if (typeof input.note !== "string") errors.push({ field: "note", message: "A observação deve ser um texto." });
    else if (input.note.trim().length > 300) errors.push({ field: "note", message: "A observação pode ter no máximo 300 caracteres." });
    else note = input.note.trim() || null;
  }

  if (input.type === "AJUSTE" && !note && !errors.some((e) => e.field === "note")) {
    errors.push({ field: "note", message: "Informe o motivo do ajuste." });
  }

  if (errors.length > 0) throw new ValidationError(errors);
  return { materialId, type: input.type, quantity, note, direction };
}

function validateMovementQuery(query) {
  const errors = [];
  const filters = {};

  if (!isBlank(query.materialId)) {
    const id = toInt(query.materialId);
    if (!Number.isInteger(id) || id <= 0) errors.push({ field: "materialId", message: "materialId deve ser um inteiro positivo." });
    else filters.materialId = id;
  }
  if (!isBlank(query.type)) {
    if (!TYPES.includes(query.type)) errors.push({ field: "type", message: "type deve ser ENTRADA ou SAIDA." });
    else filters.type = query.type;
  }
  for (const field of ["from", "to"]) {
    if (isBlank(query[field])) continue;
    if (!isValidDateString(query[field])) errors.push({ field, message: `${field} deve estar no formato AAAA-MM-DD.` });
    else filters[field] = query[field];
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    errors.push({ field: "to", message: "A data final não pode ser anterior à data inicial." });
  }
  if (!isBlank(query.limit)) {
    const limit = toInt(query.limit);
    if (!Number.isInteger(limit) || limit <= 0) errors.push({ field: "limit", message: "limit deve ser um inteiro positivo." });
    else filters.limit = Math.min(limit, 200);
  }

  if (errors.length > 0) throw new ValidationError(errors, "Parâmetros de consulta inválidos.");
  return filters;
}

function validatePeriodQuery(query) {
  if (isBlank(query.days)) return { days: 30 };
  const days = toInt(query.days);
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    throw new ValidationError([{ field: "days", message: "days deve ser um inteiro entre 1 e 365." }], "Parâmetros de consulta inválidos.");
  }
  return { days };
}

module.exports = { validateCreateMovement, validateMovementQuery, validatePeriodQuery, TYPES };
