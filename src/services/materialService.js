// AI-IMPLEMENTED
// Regras de negócio e acesso ao banco para materiais. O controller só traduz HTTP;
// tudo que envolve Prisma e regras fica aqui.
const prisma = require("../config/prisma");
const { NotFoundError, ValidationError, NotImplementedFeatureError } = require("../errors/AppError");
const { getStockStatus } = require("./stockStatus");

// Formato público de um material (o que a API devolve ao frontend).
function toMaterialResponse(material) {
  return {
    id: material.id,
    name: material.name,
    categoryId: material.categoryId,
    category: material.category ? { id: material.category.id, name: material.category.name } : undefined,
    currentQuantity: material.currentQuantity,
    reservedQuantity: material.reservedQuantity,
    // Quantidade livre para novas solicitações/retiradas (físico menos comprometido).
    availableQuantity: material.currentQuantity - material.reservedQuantity,
    minimumQuantity: material.minimumQuantity,
    unit: material.unit,
    description: material.description,
    active: material.active,
    stockStatus: getStockStatus(material.currentQuantity, material.minimumQuantity),
    createdAt: material.createdAt,
    updatedAt: material.updatedAt,
  };
}

// AI-IMPLEMENTED (busca por nome) / TEAM-TO-IMPLEMENT (demais filtros e ordenação)
// Tarefa TACO-005: hoje só "search" funciona. Implementar também:
//   - categoryId: filtrar por categoria;
//   - status ("LOW" | "OUT" | "OK"): filtrar pela situação do estoque. Dica: o Prisma não
//     compara duas colunas no "where"; avalie filtrar em JavaScript com getStockStatus()
//     ou usar prisma.$queryRaw — e justifique a escolha na apresentação;
//   - sortBy / order: ordenação por nome, quantidade ou data de cadastro.
// Os parâmetros já chegam em "filters", mas ainda são ignorados.
async function listMaterials(filters = {}) {
  const where = { active: true };

  if (filters.search) {
    where.name = { contains: filters.search, mode: "insensitive" };
  }

  const materials = await prisma.material.findMany({
    where,
    include: { category: true },
    orderBy: { name: "asc" },
  });

  return materials.map(toMaterialResponse);
}

async function getMaterialById(id) {
  const material = await prisma.material.findUnique({ where: { id }, include: { category: true } });
  if (!material) throw new NotFoundError("Material não encontrado.");
  return toMaterialResponse(material);
}

// Cria o material. Se houver saldo inicial, registra também uma ENTRADA no histórico, para
// que o saldo sempre possa ser explicado pelas movimentações. O "create" aninhado do Prisma
// roda em uma única transação: ou grava material + movimentação, ou não grava nada.
async function createMaterial(data, actor) {
  const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
  if (!category) {
    throw new ValidationError([{ field: "categoryId", message: "Categoria não encontrada." }]);
  }

  const material = await prisma.material.create({
    data: {
      name: data.name,
      categoryId: data.categoryId,
      currentQuantity: data.currentQuantity,
      minimumQuantity: data.minimumQuantity,
      unit: data.unit,
      description: data.description,
      movements:
        data.currentQuantity > 0
          ? { create: { type: "ENTRADA", quantity: data.currentQuantity, note: "Saldo inicial no cadastro" } }
          : undefined,
      history:
        data.currentQuantity > 0
          ? {
              create: {
                kind: "ENTRADA",
                quantity: data.currentQuantity,
                performedBy: actor?.name ?? null,
                note: "Saldo inicial no cadastro",
              },
            }
          : undefined,
    },
    include: { category: true },
  });

  return toMaterialResponse(material);
}

// TEAM-TO-IMPLEMENT
// Tarefa TACO-004: implementar a edição de um material existente (PUT /api/materials/:id).
// O que fazer:
//   1. criar um validator de atualização (src/validators/materialValidator.js);
//   2. buscar o material e lançar NotFoundError se não existir;
//   3. atualizar apenas nome, categoria, quantidade mínima, unidade e descrição.
// ATENÇÃO: o saldo (currentQuantity) NÃO pode ser alterado por aqui. Alteração de saldo só
// acontece por movimentações (TACO-006) — é isso que preserva o histórico.
// Enquanto isto não for implementado, a rota responde 501 e a interface mantém o botão desabilitado.
async function updateMaterial(id, data) { // eslint-disable-line no-unused-vars
  throw new NotImplementedFeatureError("A edição de materiais ainda não está disponível.");
}

module.exports = { listMaterials, getMaterialById, createMaterial, updateMaterial, toMaterialResponse };
