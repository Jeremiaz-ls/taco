// AI-IMPLEMENTED
// Controllers recebem a requisição HTTP, chamam validator/service e devolvem a resposta.
// No Express 5, erros lançados em funções async chegam sozinhos ao errorHandler.
const materialService = require("../services/materialService");
const { validateCreateMaterial } = require("../validators/materialValidator");
const { parseIdParam } = require("../validators/commonValidator");

async function list(req, res) {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  // TEAM-TO-IMPLEMENT (TACO-005): ler também categoryId, status, sortBy e order de req.query.
  const data = await materialService.listMaterials({ search: search || undefined });
  res.json({ data, total: data.length });
}

async function getById(req, res) {
  const id = parseIdParam(req.params.id);
  const data = await materialService.getMaterialById(id);
  res.json({ data });
}

async function create(req, res) {
  const input = validateCreateMaterial(req.body);
  const data = await materialService.createMaterial(input, req.actor);
  res.status(201).json({ data });
}

// TEAM-TO-IMPLEMENT
// Tarefa TACO-004: validar o corpo da requisição e devolver o material atualizado.
// Hoje o service lança 501 (Not Implemented).
async function update(req, res) {
  const id = parseIdParam(req.params.id);
  const data = await materialService.updateMaterial(id, req.body);
  res.json({ data });
}

module.exports = { list, getById, create, update };
