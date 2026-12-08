// AI-IMPLEMENTED
const prisma = require("../config/prisma");

async function listCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
}

module.exports = { listCategories };
