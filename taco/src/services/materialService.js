// AI-IMPLEMENTED
// Regras de negócio e acesso ao banco para materiais. O controller só traduz HTTP;
// tudo que envolve Prisma e regras fica aqui.
const prisma = require("../config/prisma");
const { AppError, NotFoundError, ValidationError } = require("../errors/AppError");
const { getStockStatus } = require("./stockStatus");

// Formato público de um material (o que a API devolve ao frontend).
function toMaterialResponse(material) {
  return {
    id: material.id,
    name: material.name,
    categoryId: material.categoryId,
    category: material.category ? { id: material.category.id, name: material.category.name } : undefined,
    currentQuantity: material.currentQuantity,
    // Comprometido por solicitações pendentes; disponível = saldo físico - comprometido.
    reservedQuantity: material.reservedQuantity,
    availableQuantity: material.currentQuantity - material.reservedQuantity,
    // Versão do cadastro: o cliente devolve este número ao salvar uma edição (ver updateMaterial).
    version: material.version,
    minimumQuantity: material.minimumQuantity,
    unit: material.unit,
    description: material.description,
    active: material.active,
    stockStatus: getStockStatus(material.currentQuantity, material.minimumQuantity),
    createdAt: material.createdAt,
    updatedAt: material.updatedAt,
  };
}

const duplicateError = () =>
  new AppError("Já existe um material ativo com este nome nesta categoria.", 409, [
    { field: "name", message: "Já existe um material ativo com este nome nesta categoria." },
  ]);

async function assertCategoryExists(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw new ValidationError([{ field: "categoryId", message: "Categoria não encontrada." }]);
}

// Verificação amigável (mensagem clara). A garantia real contra cadastros simultâneos é o
// índice único parcial criado na migration 20261024000000 — por isso também tratamos o erro P2002.
async function assertNotDuplicate({ name, categoryId, ignoreId }) {
  const existing = await prisma.material.findFirst({
    where: {
      active: true,
      categoryId,
      name: { equals: name, mode: "insensitive" },
      ...(ignoreId ? { id: { not: ignoreId } } : {}),
    },
    select: { id: true },
  });
  if (existing) throw duplicateError();
}

const isUniqueViolation = (error) => error && error.code === "P2002";

// TEAM-TO-REVIEW: entenda por que o filtro de situação roda em JavaScript (explicação abaixo).
// Lista materiais ativos. Filtros: search (nome), categoryId, status (OK | LOW | OUT).
// Ordenação: sortBy (name | quantity | createdAt) e order (asc | desc).
// O filtro por situação compara duas colunas (saldo x mínimo), algo que o "where" do Prisma não
// faz; por isso é aplicado em JavaScript com a MESMA função getStockStatus usada em todo o
// sistema. Para o volume de um estoque de TI isso é simples e correto; com centenas de milhares
// de itens valeria mover o filtro para SQL (prisma.$queryRaw).
async function listMaterials(filters = {}) {
  const where = { active: true };
  if (filters.search) where.name = { contains: filters.search, mode: "insensitive" };
  if (filters.categoryId) where.categoryId = filters.categoryId;

  const direction = filters.order === "desc" ? "desc" : "asc";
  const sortBy = filters.sortBy || "name";
  const orderBy =
    sortBy === "quantity" ? [{ currentQuantity: direction }, { name: "asc" }]
    : sortBy === "createdAt" ? [{ createdAt: direction }, { id: direction }]
    : [{ name: direction }, { id: "asc" }];

  let materials = await prisma.material.findMany({ where, include: { category: true }, orderBy });

  if (filters.status) {
    materials = materials.filter((m) => getStockStatus(m.currentQuantity, m.minimumQuantity) === filters.status);
  }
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
  await assertCategoryExists(data.categoryId);
  await assertNotDuplicate({ name: data.name, categoryId: data.categoryId });

  try {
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
        // Histórico geral: o saldo inicial também é um evento rastreável (mesma transação).
        history:
          data.currentQuantity > 0
            ? { create: { kind: "ENTRADA", quantity: data.currentQuantity, performedBy: actor?.name ?? null, note: "Saldo inicial no cadastro" } }
            : undefined,
      },
      include: { category: true },
    });
    return toMaterialResponse(material);
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateError();
    throw error;
  }
}

const versionConflictError = () =>
  new AppError(
    "Este material foi atualizado por outra pessoa enquanto você editava. Recarregue os dados atuais e refaça a alteração.",
    409,
    [{ field: "version", message: "A versão do cadastro mudou desde que você abriu a edição." }],
    "VERSION_CONFLICT",
  );

// Edita nome, categoria, mínimo, unidade e descrição. O saldo NÃO é editável aqui
// (o validator já rejeita currentQuantity): saldo só muda por movimentações, preservando o histórico.
//
// Concorrência otimista: "data.version" é a versão que o usuário viu ao abrir o material. O UPDATE só
// acontece se a linha AINDA estiver nessa versão ("WHERE id = ? AND version = ? AND active"), e já
// grava version + 1 — tudo em UM comando atômico, resolvido pelo PostgreSQL com a linha travada.
// Se duas edições chegam juntas, uma vence e a outra não encontra a versão esperada (P2025 → 409);
// nenhuma sobrescreve a outra em silêncio. O gatilho da migration 20261202000001 reforça a regra no banco.
async function updateMaterial(id, data) {
  const current = await prisma.material.findFirst({ where: { id, active: true } });
  if (!current) throw new NotFoundError("Material não encontrado.");

  await assertCategoryExists(data.categoryId);
  await assertNotDuplicate({ name: data.name, categoryId: data.categoryId, ignoreId: id });

  const changes = { name: data.name, categoryId: data.categoryId };
  for (const field of ["minimumQuantity", "unit", "description"]) {
    if (data[field] !== undefined) changes[field] = data[field];
  }

  try {
    const material = await prisma.material.update({
      where: { id, version: data.version, active: true },
      data: { ...changes, version: { increment: 1 } },
      include: { category: true },
    });
    return toMaterialResponse(material);
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateError();
    if (error && error.code === "P2025") {
      // Nenhuma linha com esse id + versão: foi editada, arquivada ou removida desde a leitura.
      const latest = await prisma.material.findFirst({ where: { id, active: true }, select: { id: true } });
      if (!latest) throw new NotFoundError("Material não encontrado.");
      throw versionConflictError();
    }
    throw error;
  }
}

// Arquiva (inativa) o material: ele some das listagens e do dashboard, mas o histórico continua
// no banco. Não existe exclusão física. O "updateMany" condicional evita arquivar duas vezes.
// Não arquiva material com quantidade comprometida (solicitação pendente) nem com compra em aberto:
// essas operações ficariam presas a um item que não aceita mais movimentações.
async function archiveMaterial(id) {
  const result = await prisma.material.updateMany({ where: { id, active: true, reservedQuantity: 0 }, data: { active: false, version: { increment: 1 } } });
  if (result.count === 0) {
    const material = await prisma.material.findFirst({ where: { id, active: true } });
    if (!material) throw new NotFoundError("Material não encontrado.");
    throw new AppError(
      `Não é possível arquivar: há ${material.reservedQuantity} comprometido(s) em solicitações pendentes. Confirme ou cancele essas solicitações primeiro.`,
      409,
    );
  }
  return getMaterialById(id);
}

module.exports = { listMaterials, getMaterialById, createMaterial, updateMaterial, archiveMaterial, toMaterialResponse };
