// AI-IMPLEMENTED
// Cadastro, validação, consulta, 404 e persistência de materiais (banco "taco_test").
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const { createFixtures } = require("./helpers/fixtures");

const fx = createFixtures("__teste_mat__");
const { prisma } = fx;

before(() => fx.setup());
after(() => fx.cleanup());

describe("GET /api/health", () => {
  test("responde 200 com status ok", async () => {
    const res = await fx.request().get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
  });
});

describe("POST /api/materials — criação válida e persistência", () => {
  test("cria o material, responde 201 e grava no banco", async () => {
    const res = await fx.request().post("/api/materials").send(fx.body({ name: `${fx.prefix} Cabo HDMI`, description: "  Cabo de teste  " }));
    assert.equal(res.status, 201);
    assert.equal(res.body.data.name, `${fx.prefix} Cabo HDMI`);
    assert.equal(res.body.data.description, "Cabo de teste");
    assert.equal(res.body.data.stockStatus, "OK");
    assert.equal(res.body.data.category.id, fx.category.id);

    const saved = await prisma.material.findUnique({ where: { id: res.body.data.id } });
    assert.ok(saved, "o material deveria existir no banco");
    assert.equal(saved.currentQuantity, 10);
    assert.equal(saved.minimumQuantity, 4);
    assert.equal(saved.active, true);
  });

  test("registra a ENTRADA de saldo inicial no histórico", async () => {
    const material = await fx.create({ name: `${fx.prefix} Com saldo`, currentQuantity: 7 });
    const movements = await prisma.stockMovement.findMany({ where: { materialId: material.id } });
    assert.equal(movements.length, 1);
    assert.equal(movements[0].type, "ENTRADA");
    assert.equal(movements[0].quantity, 7);
  });

  test("não cria movimentação quando o saldo inicial é zero", async () => {
    const material = await fx.create({ name: `${fx.prefix} Sem saldo`, currentQuantity: 0 });
    assert.equal(material.stockStatus, "OUT");
    assert.equal(await prisma.stockMovement.count({ where: { materialId: material.id } }), 0);
  });

  test("usa valores padrão quando omitidos", async () => {
    const res = await fx.request().post("/api/materials").send({ name: `${fx.prefix} Mínimo`, categoryId: fx.category.id });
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
      const before = await prisma.material.count();
      const res = await fx.request().post("/api/materials").send(fx.body({ name: `${fx.prefix} Inválido`, ...overrides }));
      assert.equal(res.status, 400);
      assert.ok(res.body.errors.some((e) => e.field === field), `esperava erro no campo ${field}`);
      assert.equal(await prisma.material.count(), before);
    });
  }

  test("rejeita categoria inexistente com 400", async () => {
    const res = await fx.request().post("/api/materials").send(fx.body({ name: `${fx.prefix} Sem categoria`, categoryId: 999999 }));
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].field, "categoryId");
  });

  test("rejeita JSON malformado com 400", async () => {
    const res = await fx.request().post("/api/materials").set("Content-Type", "application/json").send("{ nome: ");
    assert.equal(res.status, 400);
  });
});

describe("GET /api/materials e /api/materials/:id", () => {
  test("lista os persistidos e filtra pela busca por nome", async () => {
    const created = await fx.create({ name: `${fx.prefix} Busca Unica XYZ` });
    const all = await fx.request().get("/api/materials");
    assert.equal(all.status, 200);
    assert.ok(all.body.data.some((m) => m.id === created.id));

    const found = await fx.request().get("/api/materials").query({ search: "busca unica xyz" });
    assert.equal(found.body.total, 1);
    assert.equal(found.body.data[0].id, created.id);

    const none = await fx.request().get("/api/materials").query({ search: "nada-com-este-nome-123" });
    assert.equal(none.body.total, 0);
  });

  test("retorna o material pelo id", async () => {
    const created = await fx.create({ name: `${fx.prefix} Detalhe` });
    const res = await fx.request().get(`/api/materials/${created.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.name, `${fx.prefix} Detalhe`);
  });

  test("retorna 404 para material inexistente", async () => {
    const res = await fx.request().get("/api/materials/999999");
    assert.equal(res.status, 404);
    assert.match(res.body.message, /não encontrado/i);
  });

  test("retorna 400 para identificador inválido", async () => {
    assert.equal((await fx.request().get("/api/materials/abc")).status, 400);
  });
});

describe("Integridade no banco de dados", () => {
  test("o PostgreSQL recusa saldo negativo mesmo ignorando a API (CHECK)", async () => {
    await assert.rejects(prisma.material.create({ data: { name: `${fx.prefix} Negativo`, categoryId: fx.category.id, currentQuantity: -5 } }));
  });

  test("o PostgreSQL recusa apagar material com movimentações (onDelete Restrict)", async () => {
    const material = await fx.create({ name: `${fx.prefix} Com histórico`, currentQuantity: 3 });
    await assert.rejects(prisma.material.delete({ where: { id: material.id } }));
    assert.ok(await prisma.material.findUnique({ where: { id: material.id } }));
  });

  test("o PostgreSQL recusa movimentação com quantidade zero (CHECK)", async () => {
    const material = await fx.create({ name: `${fx.prefix} Qtd zero`, currentQuantity: 0 });
    await assert.rejects(prisma.stockMovement.create({ data: { materialId: material.id, type: "ENTRADA", quantity: 0 } }));
  });
});

describe("Rotas auxiliares", () => {
  test("GET /api/categories devolve as categorias", async () => {
    const res = await fx.request().get("/api/categories");
    assert.equal(res.status, 200);
    assert.ok(res.body.data.some((c) => c.id === fx.category.id));
  });

  test("rota inexistente devolve 404 em JSON", async () => {
    assert.equal((await fx.request().get("/api/nao-existe")).status, 404);
  });
});
