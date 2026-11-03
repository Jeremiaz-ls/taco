// AI-IMPLEMENTED
const dashboardService = require("../services/dashboardService");

async function summary(req, res) {
  const data = await dashboardService.getSummary();
  res.json({ data });
}

module.exports = { summary };
