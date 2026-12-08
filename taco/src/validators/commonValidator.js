// AI-IMPLEMENTED
// Validações reutilizáveis entre os módulos.
const { ValidationError } = require("../errors/AppError");

// Converte um parâmetro de rota (string) em inteiro positivo ou lança 400.
function parseIdParam(raw, field = "id") {
  if (!/^\d+$/.test(String(raw)) || Number(raw) <= 0 || !Number.isSafeInteger(Number(raw))) {
    throw new ValidationError([{ field, message: "O identificador deve ser um número inteiro positivo." }]);
  }
  return Number(raw);
}

module.exports = { parseIdParam };
