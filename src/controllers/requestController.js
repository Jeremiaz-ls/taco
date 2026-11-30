// Retiradas e solicitações de materiais (HTTP apenas; regras em services/requestService).
const { can } = require("../auth/permissions");
const { NotFoundError } = require("../errors/AppError");
const requestService = require("../services/requestService");
const { validateCreateRequest, validateCancel, validateRequestFilters } = require("../validators/requestValidator");
const { parseIdParam } = require("../validators/commonValidator");

async function list(req, res) {
  const filters = validateRequestFilters(req.query);
  // Colaborador enxerga SOMENTE as próprias solicitações (filtro imposto aqui, não pelo cliente).
  if (!can(req.user.role, "request:read:all")) filters.scope = { createdById: req.user.id };
  const data = await requestService.listRequests(filters);
  res.json({ data, total: data.length });
}

async function getById(req, res) {
  const data = await requestService.getRequestById(parseIdParam(req.params.id));
  // Para o colaborador, solicitação de outra pessoa aparece como inexistente (não revela que existe).
  if (!can(req.user.role, "request:read:all") && data.createdById !== req.user.id) throw new NotFoundError("Solicitação não encontrada.");
  res.json({ data });
}

// POST /api/requests — solicitação antecipada (fica PENDENTE e compromete a quantidade).
async function createAdvance(req, res) {
  const input = validateCreateRequest(req.body, "ANTECIPADA");
  const data = await requestService.createRequest(input, req.actor);
  res.status(201).json({ data });
}

// POST /api/withdrawals — retirada imediata (baixa na hora).
async function createImmediate(req, res) {
  const input = validateCreateRequest(req.body, "IMEDIATA");
  const data = await requestService.createRequest(input, req.actor);
  res.status(201).json({ data });
}

async function confirm(req, res) {
  const data = await requestService.confirmRequest(parseIdParam(req.params.id), req.actor);
  res.json({ data });
}

async function cancel(req, res) {
  const id = parseIdParam(req.params.id);
  const input = validateCancel(req.body);
  const data = await requestService.cancelRequest(id, input, req.actor);
  res.json({ data });
}

module.exports = { list, getById, createAdvance, createImmediate, confirm, cancel };
