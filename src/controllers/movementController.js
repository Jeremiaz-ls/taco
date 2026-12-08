// Movimentações de saldo: consulta do livro-razão e registro de ENTRADA / SAIDA / AJUSTE.
const movementService = require("../services/movementService");
const { can } = require("../auth/permissions");
const { ForbiddenError } = require("../errors/AppError");
const { validateCreateMovement, validateMovementQuery } = require("../validators/movementValidator");

const PERMISSION_BY_TYPE = { ENTRADA: "stock:entry", SAIDA: "stock:exit", AJUSTE: "stock:adjust" };

async function list(req, res) {
  const filters = validateMovementQuery(req.query);
  const data = await movementService.listMovements(filters);
  res.json({ data });
}

async function create(req, res) {
  const input = validateCreateMovement(req.body);
  if (!can(req.user.role, PERMISSION_BY_TYPE[input.type])) {
    throw new ForbiddenError("Seu perfil não pode registrar este tipo de movimentação.");
  }
  const { movement, material } = await movementService.registerMovement(input, req.actor);
  res.status(201).json({ data: movement, material });
}

module.exports = { list, create };
