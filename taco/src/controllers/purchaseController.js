const purchaseService = require("../services/purchaseService");
const v = require("../validators/purchaseValidator");
const { parseIdParam } = require("../validators/commonValidator");

async function list(req, res) {
  const data = await purchaseService.listPurchases(v.validatePurchaseFilters(req.query));
  res.json({ data, total: data.length });
}
async function getById(req, res) {
  res.json({ data: await purchaseService.getPurchaseById(parseIdParam(req.params.id)) });
}
async function create(req, res) {
  const data = await purchaseService.createPurchase(v.validateCreatePurchase(req.body), req.actor);
  res.status(201).json({ data });
}
async function changeStatus(req, res) {
  const id = parseIdParam(req.params.id);
  res.json({ data: await purchaseService.changeStatus(id, v.validateStatusChange(req.body), req.actor) });
}
async function receive(req, res) {
  const id = parseIdParam(req.params.id);
  res.json({ data: await purchaseService.receivePurchase(id, v.validateReceive(req.body), req.actor) });
}

module.exports = { list, getById, create, changeStatus, receive };
