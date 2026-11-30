// Validação de POST /api/movements (ENTRADA e AJUSTE).
const { ValidationError } = require("../errors/AppError");
const { readPositiveInt, readText } = require("./requestValidator");

function validateCreateMovement(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];

  const materialId = readPositiveInt(input, "materialId", "O material", errors);
  const quantity = readPositiveInt(input, "quantity", "A quantidade", errors);
  const type = input.type;

  if (type === "SAIDA") {
    errors.push({ field: "type", message: "Saídas são registradas como retiradas (colaborador, requisitante e local obrigatórios): use /api/withdrawals." });
  } else if (type !== "ENTRADA" && type !== "AJUSTE") {
    errors.push({ field: "type", message: "O tipo deve ser ENTRADA ou AJUSTE." });
  }

  let direction;
  let note = readText(input, "note", "A observação", errors, { max: 300 });
  if (type === "AJUSTE") {
    direction = input.direction;
    if (direction !== "AUMENTAR" && direction !== "DIMINUIR") {
      errors.push({ field: "direction", message: "Informe se o ajuste deve AUMENTAR ou DIMINUIR o saldo." });
    }
    if (!note) errors.push({ field: "note", message: "Informe o motivo do ajuste." });
  }

  if (errors.length > 0) throw new ValidationError(errors);
  return { materialId, quantity, type, direction, note };
}

module.exports = { validateCreateMovement };
