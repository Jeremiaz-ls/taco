// AI-IMPLEMENTED (listagem) / TEAM-TO-IMPLEMENT (registro)
const movementService = require("../services/movementService");

async function list(req, res) {
  const requested = Number(req.query.limit);
  const limit = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 200) : 50;
  const data = await movementService.listMovements({ limit });
  res.json({ data });
}

// TEAM-TO-IMPLEMENT
// Tarefa TACO-006: validar o corpo (materialId, type, quantity, note) e responder 201.
// Hoje o service lança 501 (Not Implemented).
async function create(req, res) {
  const data = await movementService.registerMovement(req.body);
  res.status(201).json({ data });
}

module.exports = { list, create };
