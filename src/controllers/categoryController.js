// AI-IMPLEMENTED
const categoryService = require("../services/categoryService");

async function list(req, res) {
  const data = await categoryService.listCategories();
  res.json({ data });
}

module.exports = { list };
