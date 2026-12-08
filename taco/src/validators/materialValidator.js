// AI-IMPLEMENTED
// Validação das entradas de materiais: corpo do cadastro (POST), da edição (PUT) e
// parâmetros de busca/filtro/ordenação (GET). Todas devolvem dados já normalizados
// (texto sem espaços sobrando, números inteiros) ou lançam ValidationError (HTTP 400).
const { ValidationError } = require("../errors/AppError");

const UNITS = ["UNIDADE", "METRO", "ROLO", "PACOTE"];
const STATUSES = ["OK", "LOW", "OUT"];
const SORT_FIELDS = ["name", "quantity", "createdAt"];
const MAX_QUANTITY = 1_000_000;

const isBlank = (value) => value === undefined || value === null || value === "";

function readName(input, errors) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 120) {
    errors.push({ field: "name", message: "O nome é obrigatório e deve ter entre 2 e 120 caracteres." });
  }
  return name;
}

function readCategoryId(input, errors) {
  const raw = typeof input.categoryId === "string" ? input.categoryId.trim() : input.categoryId;
  const categoryId = Number(raw);
  if (isBlank(raw) || !Number.isInteger(categoryId) || categoryId <= 0) {
    errors.push({ field: "categoryId", message: "Selecione uma categoria válida." });
  }
  return categoryId;
}

function readNonNegativeInt(input, field, label, errors, defaultValue) {
  const raw = input[field];
  if (isBlank(raw)) return defaultValue;
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    errors.push({ field, message: `${label} deve ser um número inteiro maior ou igual a zero.` });
    return undefined;
  }
  if (value > MAX_QUANTITY) {
    errors.push({ field, message: `${label} não pode ser maior que 1.000.000.` });
    return undefined;
  }
  return value;
}

function readUnit(input, errors, defaultValue) {
  if (isBlank(input.unit)) return defaultValue;
  if (!UNITS.includes(input.unit)) {
    errors.push({ field: "unit", message: `A unidade deve ser uma de: ${UNITS.join(", ")}.` });
    return undefined;
  }
  return input.unit;
}

// Retorna undefined quando o campo não foi enviado (mantém o valor atual na edição) e null quando foi enviado vazio.
function readDescription(input, errors) {
  if (input.description === undefined) return undefined;
  if (input.description === null || input.description === "") return null;
  if (typeof input.description !== "string") {
    errors.push({ field: "description", message: "A descrição deve ser um texto." });
    return undefined;
  }
  const text = input.description.trim();
  if (text.length > 500) {
    errors.push({ field: "description", message: "A descrição pode ter no máximo 500 caracteres." });
    return undefined;
  }
  return text || null;
}

const asObject = (body) => (body && typeof body === "object" && !Array.isArray(body) ? body : {});

function validateCreateMaterial(body) {
  const input = asObject(body);
  const errors = [];
  const name = readName(input, errors);
  const categoryId = readCategoryId(input, errors);
  const currentQuantity = readNonNegativeInt(input, "currentQuantity", "A quantidade atual", errors, 0);
  const minimumQuantity = readNonNegativeInt(input, "minimumQuantity", "A quantidade mínima", errors, 0);
  const unit = readUnit(input, errors, "UNIDADE");
  const description = readDescription(input, errors) ?? null;
  if (errors.length > 0) throw new ValidationError(errors);
  return { name, categoryId, currentQuantity, minimumQuantity, unit, description };
}

// "version" é obrigatório na edição: é o número lido ao abrir o material (controle de concorrência).
function readVersion(input, errors) {
  const raw = typeof input.version === "string" && input.version.trim() !== "" ? Number(input.version) : input.version;
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1 || raw > 2_147_483_647) {
    errors.push({ field: "version", message: "Informe a versão do cadastro (campo version) lida ao abrir o material." });
    return undefined;
  }
  return raw;
}

// Edição: nome e categoria são obrigatórios; os demais campos, se omitidos, ficam como estão.
// O saldo (currentQuantity) NUNCA pode ser alterado aqui — só por movimentações.
function validateUpdateMaterial(body) {
  const input = asObject(body);
  const errors = [];
  if (input.currentQuantity !== undefined) {
    errors.push({ field: "currentQuantity", message: "O saldo não pode ser alterado pela edição. Registre uma entrada ou saída." });
  }
  const name = readName(input, errors);
  const categoryId = readCategoryId(input, errors);
  const minimumQuantity = readNonNegativeInt(input, "minimumQuantity", "A quantidade mínima", errors, undefined);
  const unit = readUnit(input, errors, undefined);
  const description = readDescription(input, errors);
  const version = readVersion(input, errors);
  if (errors.length > 0) throw new ValidationError(errors);
  return { name, categoryId, minimumQuantity, unit, description, version };
}

// Parâmetros de GET /api/materials. Valor inválido responde 400 (não é ignorado em silêncio).
function validateMaterialQuery(query) {
  const errors = [];
  const filters = {};

  if (typeof query.search === "string" && query.search.trim()) filters.search = query.search.trim();

  if (!isBlank(query.categoryId)) {
    const id = Number(query.categoryId);
    if (!Number.isInteger(id) || id <= 0) errors.push({ field: "categoryId", message: "categoryId deve ser um inteiro positivo." });
    else filters.categoryId = id;
  }
  if (!isBlank(query.status)) {
    if (!STATUSES.includes(query.status)) errors.push({ field: "status", message: `status deve ser um de: ${STATUSES.join(", ")}.` });
    else filters.status = query.status;
  }
  if (!isBlank(query.sortBy)) {
    if (!SORT_FIELDS.includes(query.sortBy)) errors.push({ field: "sortBy", message: `sortBy deve ser um de: ${SORT_FIELDS.join(", ")}.` });
    else filters.sortBy = query.sortBy;
  }
  if (!isBlank(query.order)) {
    if (!["asc", "desc"].includes(query.order)) errors.push({ field: "order", message: "order deve ser asc ou desc." });
    else filters.order = query.order;
  }

  if (errors.length > 0) throw new ValidationError(errors, "Parâmetros de consulta inválidos.");
  return filters;
}

module.exports = { validateCreateMaterial, validateUpdateMaterial, validateMaterialQuery, UNITS, STATUSES };
