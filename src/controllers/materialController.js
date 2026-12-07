// AI-IMPLEMENTED
// Controllers recebem a requisição HTTP, chamam validator/service e devolvem a resposta.
// No Express 5, erros lançados em funções async chegam sozinhos ao errorHandler.
const materialService = require("../services/materialService");
const {
  validateCreateMaterial,
  validateUpdateMaterial,
  validateMaterialQuery,
} = require("../validators/materialValidator");
const { parseIdParam } = require("../validators/commonValidator");

async function list(req, res) {
  const filters = validateMaterialQuery(req.query);
  const data = await materialService.listMaterials(filters);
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

async function update(req, res) {
  const id = parseIdParam(req.params.id);
  const input = validateUpdateMaterial(req.body);
  const data = await materialService.updateMaterial(id, input);
  res.json({ data });
}

async function archive(req, res) {
  const id = parseIdParam(req.params.id);
  const data = await materialService.archiveMaterial(id);
  res.json({ data });
}

module.exports = { list, getById, create, update, archive };
