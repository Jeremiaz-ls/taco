// Validação dos corpos/filtros de retiradas e solicitações. Devolve dados normalizados
// ou lança ValidationError (HTTP 400).
const { ValidationError } = require("../errors/AppError");
const { LOCATIONS } = require("../services/locations");

const MAX_QUANTITY = 1_000_000;
const REQUEST_STATUSES = ["PENDENTE", "CONCLUIDA", "CANCELADA"];

function isBlank(v) {
  return v === undefined || v === null || (typeof v === "string" && v.trim() === "");
}

function readText(input, field, label, errors, { required = false, max = 120 } = {}) {
  const raw = input[field];
  if (isBlank(raw)) {
    if (required) errors.push({ field, message: `${label} é obrigatório.` });
    return null;
  }
  if (typeof raw !== "string") {
    errors.push({ field, message: `${label} deve ser um texto.` });
    return null;
  }
  const value = raw.trim().replace(/\s+/g, " ");
  if (value.length > max) {
    errors.push({ field, message: `${label} pode ter no máximo ${max} caracteres.` });
    return null;
  }
  return value;
}

function readPositiveInt(input, field, label, errors) {
  const raw = input[field];
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    errors.push({ field, message: `${label} deve ser um número inteiro maior que zero.` });
    return undefined;
  }
  if (value > MAX_QUANTITY) {
    errors.push({ field, message: `${label} não pode ser maior que 1.000.000.` });
    return undefined;
  }
  return value;
}

// Aceita "AAAA-MM-DD" e confere se é uma data real do calendário.
function parseDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined;
  return date;
}

function todayString(now = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// mode: "ANTECIPADA" (cria PENDENTE) ou "IMEDIATA" (baixa na hora).
function validateCreateRequest(body, mode, now = new Date()) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];

  const materialId = readPositiveInt(input, "materialId", "O material", errors);
  const quantity = readPositiveInt(input, "quantity", "A quantidade", errors);
  const collaborator = readText(input, "collaborator", "O colaborador", errors, { required: true });
  const requester = readText(input, "requester", "O requisitante", errors, { required: true });
  const notes = readText(input, "notes", "As observações", errors, { max: 500 });

  const location = input.location;
  let locationOther = null;
  if (!LOCATIONS.includes(location)) {
    errors.push({ field: "location", message: `O local deve ser um de: ${LOCATIONS.join(", ")}.` });
  } else if (location === "OUTROS") {
    locationOther = readText(input, "locationOther", "O local ou setor", errors, { required: true });
  }

  let expectedDate = null;
  if (mode === "ANTECIPADA" && !isBlank(input.expectedDate)) {
    const parsed = parseDateOnly(input.expectedDate);
    if (!parsed) {
      errors.push({ field: "expectedDate", message: "A data prevista deve estar no formato AAAA-MM-DD e ser uma data válida." });
    } else if (input.expectedDate < todayString(now)) {
      errors.push({ field: "expectedDate", message: "A data prevista não pode estar no passado." });
    } else {
      expectedDate = parsed;
    }
  }

  if (errors.length > 0) throw new ValidationError(errors);
  return { materialId, quantity, collaborator, requester, location, locationOther, notes, expectedDate, mode };
}

function validateCancel(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];
  const reason = readText(input, "reason", "O motivo", errors, { max: 300 });
  if (errors.length > 0) throw new ValidationError(errors);
  return { reason };
}

// Filtros de listagem (query string). Valores inválidos → 400.
function validateRequestFilters(query) {
  const errors = [];
  const filters = {};

  if (!isBlank(query.status)) {
    if (!REQUEST_STATUSES.includes(query.status)) {
      errors.push({ field: "status", message: `A situação deve ser uma de: ${REQUEST_STATUSES.join(", ")}.` });
    } else filters.status = query.status;
  }
  if (!isBlank(query.materialId)) {
    if (!/^\d+$/.test(String(query.materialId)) || Number(query.materialId) <= 0) {
      errors.push({ field: "materialId", message: "Material inválido." });
    } else filters.materialId = Number(query.materialId);
  }
  if (!isBlank(query.location)) {
    if (!LOCATIONS.includes(query.location)) {
      errors.push({ field: "location", message: `O local deve ser um de: ${LOCATIONS.join(", ")}.` });
    } else filters.location = query.location;
  }
  if (typeof query.collaborator === "string" && query.collaborator.trim()) filters.collaborator = query.collaborator.trim();
  Object.assign(filters, validatePeriod(query, errors));

  if (errors.length > 0) throw new ValidationError(errors);
  return filters;
}

// Período "from"/"to" (AAAA-MM-DD, inclusivo, no fuso do servidor).
function validatePeriod(query, errors) {
  const out = {};
  for (const [field, suffix] of [["from", "T00:00:00.000"], ["to", "T23:59:59.999"]]) {
    if (isBlank(query[field])) continue;
    if (!parseDateOnly(String(query[field]))) {
      errors.push({ field, message: `A data "${field === "from" ? "de" : "até"}" deve estar no formato AAAA-MM-DD.` });
    } else {
      out[field] = new Date(`${query[field]}${suffix}`);
    }
  }
  if (out.from && out.to && out.from > out.to) {
    errors.push({ field: "from", message: "A data inicial não pode ser maior que a final." });
  }
  return out;
}

module.exports = {
  validateCreateRequest,
  validateCancel,
  validateRequestFilters,
  validatePeriod,
  readText,
  readPositiveInt,
  parseDateOnly,
  todayString,
  isBlank,
  REQUEST_STATUSES,
};
