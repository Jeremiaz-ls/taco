// AI-IMPLEMENTED
// Testes de integração da API de materiais: chamam as rotas de verdade e conferem o
// que ficou gravado no PostgreSQL (banco "taco_test").
require("./helpers/testEnv");
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
const { cleanupByPrefix } = require("./helpers/cleanup");
const { createTestUser, authed } = require("./helpers/auth");

const PREFIX = "__teste__";
let category;
let adminToken;
// Rotas protegidas: todas as chamadas abaixo usam um administrador (permissões por perfil: tests/auth.test.js).
const api = () => authed(app, adminToken);

before(async () => {
  adminToken = (await createTestUser(PREFIX, "ADMIN", "Administrador de teste")).token;
  category = await prisma.category.upsert({
    where: { name: `${PREFIX} Categoria` },
    update: {},
    create: { name: `${PREFIX} Categoria` },
  });
});

after(async () => {
  // Limpeza só dos dados criados pelos testes (o banco de testes é separado do de desenvolvimento).
  await cleanupByPrefix(prisma, PREFIX);
  await prisma.$disconnect();
});

const validBody = (overrides = {}) => ({
  name: `${PREFIX} Cabo HDMI`,
  categoryId: category.id,
  currentQuantity: 10,
  minimumQuantity: 4,
  unit: "UNIDADE",
  description: "  Cabo de teste  ",
  ...overrides,
});

describe("GET /api/health", () => {
  test("responde 200 com status ok", async () => {
    const res = await request(app).get("/api/health"); // pública: sem token
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
  });
});

describe("POST /api/materials — criação válida e persistência", () => {
  test("cria o material, responde 201 e grava no banco", async () => {
    const res = await api().post("/api/materials").send(validBody());
    assert.equal(res.status, 201);
    assert.equal(res.body.data.name, `${PREFIX} Cabo HDMI`);
    assert.equal(res.body.data.description, "Cabo de teste"); // espaços removidos
    assert.equal(res.body.data.stockStatus, "OK");
    assert.equal(res.body.data.category.id, category.id);

    // Persistência: consulta direta ao banco, sem passar pela API.
    const saved = await prisma.material.findUnique({ where: { id: res.body.data.id } });
    assert.ok(saved, "o material deveria existir no banco");
    assert.equal(saved.currentQuantity, 10);
    assert.equal(saved.minimumQuantity, 4);
    assert.equal(saved.active, true);
  });

  test("registra a ENTRADA de saldo inicial no histórico", async () => {
    const res = await api().post("/api/materials").send(validBody({ name: `${PREFIX} Com saldo`, currentQuantity: 7 }));
    assert.equal(res.status, 201);
    const movements = await prisma.stockMovement.findMany({ where: { materialId: res.body.data.id } });
    assert.equal(movements.length, 1);
    assert.equal(movements[0].type, "ENTRADA");
    assert.equal(movements[0].quantity, 7);
  });

  test("não cria movimentação quando o saldo inicial é zero", async () => {
    const res = await api().post("/api/materials").send(validBody({ name: `${PREFIX} Sem saldo`, currentQuantity: 0 }));
    assert.equal(res.status, 201);
    assert.equal(res.body.data.stockStatus, "OUT");
    const count = await prisma.stockMovement.count({ where: { materialId: res.body.data.id } });
    assert.equal(count, 0);
  });

  test("usa valores padrão (unidade e quantidades) quando omitidos", async () => {
    const res = await api().post("/api/materials").send({ name: `${PREFIX} Mínimo`, categoryId: category.id });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.unit, "UNIDADE");
    assert.equal(res.body.data.currentQuantity, 0);
    assert.equal(res.body.data.minimumQuantity, 0);
  });
});

describe("POST /api/materials — rejeição de dados inválidos", () => {
  const cases = [
    ["nome vazio", { name: "   " }, "name"],
    ["nome curto demais", { name: "a" }, "name"],
    ["categoria ausente", { categoryId: undefined }, "categoryId"],
    ["quantidade negativa", { currentQuantity: -1 }, "currentQuantity"],
    ["quantidade decimal", { currentQuantity: 2.5 }, "currentQuantity"],
    ["quantidade mínima negativa", { minimumQuantity: -3 }, "minimumQuantity"],
    ["unidade inexistente", { unit: "CAIXA" }, "unit"],
    ["descrição longa demais", { description: "x".repeat(501) }, "description"],
  ];

  for (const [label, overrides, field] of cases) {
    test(`rejeita ${label} com 400 e não grava nada`, async () => {
      const name = `${PREFIX} Inválido ${label}`;
      const body = validBody({ name: label === "nome vazio" || label === "nome curto demais" ? overrides.name : name, ...overrides });
      const before = await prisma.material.count();
      const res = await api().post("/api/materials").send(body);
      assert.equal(res.status, 400);
      assert.ok(res.body.errors.some((e) => e.field === field), `esperava erro no campo ${field}`);
      assert.equal(await prisma.material.count(), before);
    });
  }

  test("rejeita categoria inexistente com 400", async () => {
    const res = await api().post("/api/materials").send(validBody({ name: `${PREFIX} Sem categoria`, categoryId: 999999 }));
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].field, "categoryId");
  });

  test("rejeita JSON malformado com 400", async () => {
    const res = await api().post("/api/materials").set("Content-Type", "application/json").send("{ nome: ");
    assert.equal(res.status, 400);
  });
});

describe("GET /api/materials", () => {
  test("lista os materiais persistidos e filtra pela busca por nome", async () => {
    const created = await api().post("/api/materials").send(validBody({ name: `${PREFIX} Busca Unica XYZ` }));
    assert.equal(created.status, 201);

    const all = await api().get("/api/materials");
    assert.equal(all.status, 200);
    assert.ok(all.body.data.some((m) => m.id === created.body.data.id));

    const found = await api().get("/api/materials").query({ search: "busca unica xyz" });
    assert.equal(found.status, 200);
    assert.equal(found.body.total, 1);
    assert.equal(found.body.data[0].id, created.body.data.id);

    const none = await api().get("/api/materials").query({ search: "nada-com-este-nome-123" });
    assert.equal(none.body.total, 0);
  });

  test("não lista materiais arquivados", async () => {
    const created = await api().post("/api/materials").send(validBody({ name: `${PREFIX} Arquivado` }));
    await prisma.material.update({ where: { id: created.body.data.id }, data: { active: false } });
    const res = await api().get("/api/materials").query({ search: "Arquivado" });
    assert.ok(!res.body.data.some((m) => m.id === created.body.data.id));
  });
});

describe("GET /api/materials/:id", () => {
  test("retorna o material existente", async () => {
    const created = await api().post("/api/materials").send(validBody({ name: `${PREFIX} Detalhe` }));
    const res = await api().get(`/api/materials/${created.body.data.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.name, `${PREFIX} Detalhe`);
  });

  test("retorna 404 para material inexistente", async () => {
    const res = await api().get("/api/materials/999999");
    assert.equal(res.status, 404);
    assert.match(res.body.message, /não encontrado/i);
  });

  test("retorna 400 para identificador inválido", async () => {
    const res = await api().get("/api/materials/abc");
    assert.equal(res.status, 400);
  });
});

describe("Integridade no banco de dados", () => {
  test("o PostgreSQL recusa saldo negativo mesmo ignorando a API (restrição CHECK)", async () => {
    await assert.rejects(
      prisma.material.create({ data: { name: `${PREFIX} Negativo`, categoryId: category.id, currentQuantity: -5 } }),
    );
  });

  test("o PostgreSQL recusa apagar material que possui movimentações (onDelete Restrict)", async () => {
    const created = await api().post("/api/materials").send(validBody({ name: `${PREFIX} Com histórico`, currentQuantity: 3 }));
    await assert.rejects(prisma.material.delete({ where: { id: created.body.data.id } }));
    assert.ok(await prisma.material.findUnique({ where: { id: created.body.data.id } }));
  });
});

describe("Rotas auxiliares", () => {
  test("GET /api/categories devolve as categorias", async () => {
    const res = await api().get("/api/categories");
    assert.equal(res.status, 200);
    assert.ok(res.body.data.some((c) => c.id === category.id));
  });

  test("GET /api/dashboard/summary devolve números coerentes", async () => {
    const res = await api().get("/api/dashboard/summary");
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.equal(d.totalMaterials, await prisma.material.count({ where: { active: true } }));
    assert.ok(d.lowStock >= 0 && d.outOfStock >= 0);
    assert.ok(Array.isArray(d.materialsByCategory));
  });

  test("rota inexistente devolve 404 em JSON", async () => {
    const res = await api().get("/api/nao-existe");
    assert.equal(res.status, 404);
  });
});
