const historyService = require("../services/historyService");

async function list(req, res) {
  const filters = historyService.validateHistoryFilters(req.query);
  const data = await historyService.listHistory(filters);
  res.json({ data, total: data.length });
}

module.exports = { list };
