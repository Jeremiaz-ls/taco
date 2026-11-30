// Movimentações de saldo: consulta do livro-razão e registro de ENTRADA / AJUSTE.
const movementService = require("../services/movementService");
const { can } = require("../auth/permissions");
const { ForbiddenError } = require("../errors/AppError");
const { validateCreateMovement } = require("../validators/movementValidator");

async function list(req, res) {
  const requested = Number(req.query.limit);
  const limit = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 200) : 50;
  const data = await movementService.listMovements({ limit });
  res.json({ data });
}

async function create(req, res) {
  const input = validateCreateMovement(req.body);
  const needed = input.type === "AJUSTE" ? "stock:adjust" : "stock:entry";
  if (!can(req.user.role, needed)) throw new ForbiddenError("Seu perfil não pode registrar este tipo de movimentação.");
  const data = await movementService.registerMovement(input, req.actor);
  res.status(201).json({ data });
}

module.exports = { list, create };
