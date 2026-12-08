// AI-IMPLEMENTED
const dashboardService = require("../services/dashboardService");
const { validatePeriodQuery } = require("../validators/movementValidator");

async function summary(req, res) {
  const data = await dashboardService.getSummary();
  res.json({ data });
}

async function movementsByPeriod(req, res) {
  const { days } = validatePeriodQuery(req.query);
  const data = await dashboardService.getMovementsByPeriod(days);
  res.json({ data });
}

module.exports = { summary, movementsByPeriod };
