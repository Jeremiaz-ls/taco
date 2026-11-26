const { ValidationError } = require("../errors/AppError");

function validateMovement(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];

  const materialId = Number(input.materialId);

  if (
    input.materialId === undefined ||
    input.materialId === null ||
    input.materialId === "" ||
    !Number.isInteger(materialId) ||
    materialId <= 0
  ) {
    errors.push({
      field: "materialId",
      message: "Selecione um material válido."
    });
  }

  if (errors.length > 0) {
    throw new ValidationError(errors);
  }

  return { materialId };
}

module.exports = { validateMovement };