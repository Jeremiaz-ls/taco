// AI-IMPLEMENTED
// Validação do corpo de POST /api/materials. Retorna os dados já normalizados
// (texto sem espaços sobrando, números inteiros) ou lança ValidationError (HTTP 400).
//
// TEAM-TO-IMPLEMENT
// Tarefa TACO-007: acrescentar uma validação específica de negócio, por exemplo
// impedir dois materiais ativos com o mesmo nome na mesma categoria. Essa regra exige
// consultar o banco — pense se ela pertence ao validator ou ao service
// (veja docs/PLANO_DE_DESENVOLVIMENTO.md).
const { ValidationError } = require("../errors/AppError");

const UNITS = ["UNIDADE", "METRO", "ROLO", "PACOTE"];

function isBlank(value) {
  return value === undefined || value === null || value === "";
}

function readNonNegativeInt(body, field, label, errors, defaultValue = 0) {
  const raw = body[field];
  if (isBlank(raw)) return defaultValue;
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    errors.push({ field, message: `${label} deve ser um número inteiro maior ou igual a zero.` });
    return undefined;
  }
  if (value > 1_000_000) {
    errors.push({ field, message: `${label} não pode ser maior que 1.000.000.` });
    return undefined;
  }
  return value;
}

function validateCreateMaterial(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];

  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 120) {
    errors.push({ field: "name", message: "O nome é obrigatório e deve ter entre 2 e 120 caracteres." });
  }

  const rawCategory = typeof input.categoryId === "string" ? input.categoryId.trim() : input.categoryId;
  const categoryId = Number(rawCategory);
  if (isBlank(rawCategory) || !Number.isInteger(categoryId) || categoryId <= 0) {
    errors.push({ field: "categoryId", message: "Selecione uma categoria válida." });
  }

  const currentQuantity = readNonNegativeInt(input, "currentQuantity", "A quantidade atual", errors);
  const minimumQuantity = readNonNegativeInt(input, "minimumQuantity", "A quantidade mínima", errors);

  const unit = isBlank(input.unit) ? "UNIDADE" : input.unit;
  if (!UNITS.includes(unit)) {
    errors.push({ field: "unit", message: `A unidade deve ser uma de: ${UNITS.join(", ")}.` });
  }

  let description = null;
  if (!isBlank(input.description)) {
    if (typeof input.description !== "string") {
      errors.push({ field: "description", message: "A descrição deve ser um texto." });
    } else if (input.description.trim().length > 500) {
      errors.push({ field: "description", message: "A descrição pode ter no máximo 500 caracteres." });
    } else {
      description = input.description.trim() || null;
    }
  }

  if (errors.length > 0) throw new ValidationError(errors);

  return { name, categoryId, currentQuantity, minimumQuantity, unit, description };
}

module.exports = { validateCreateMaterial, UNITS };
