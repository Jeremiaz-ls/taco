// AI-IMPLEMENTED
// Edição, filtros/ordenação, duplicidade e arquivamento (TACO-004, 005, 007, 011).
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const { createFixtures } = require("./helpers/fixtures");

const fx = createFixtures("__teste_ger__");
const { prisma } = fx;

before(() => fx.setup());
after(() => fx.cleanup());

describe("PUT /api/materials/:id — edição", () => {
  test("atualiza nome, categoria, mínimo, unidade e descrição", async () => {
    const m = await fx.create({ name: `${fx.prefix} Editável`, currentQuantity: 6 });
    const res = await fx.request().put(`/api/materials/${m.id}`).send({ version: m.version,
      name: `  ${fx.prefix} Editado  `, categoryId: fx.otherCategory.id, minimumQuantity: 9, unit: "PACOTE", description: "Nova descrição",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.name, `${fx.prefix} Editado`);
    assert.equal(res.body.data.category.id, fx.otherCategory.id);
    assert.equal(res.body.data.minimumQuantity, 9);
    assert.equal(res.body.data.unit, "PACOTE");
    assert.equal(res.body.data.stockStatus, "LOW"); // 6 <= 9

    const saved = await prisma.material.findUnique({ where: { id: m.id } });
    assert.equal(saved.name, `${fx.prefix} Editado`);
    assert.equal(saved.description, "Nova descrição");
    assert.ok(saved.updatedAt > saved.createdAt || saved.updatedAt.getTime() === saved.createdAt.getTime());
  });

  test("campos opcionais omitidos permanecem como estavam; descrição vazia limpa o campo", async () => {
    const m = await fx.create({ name: `${fx.prefix} Parcial`, unit: "ROLO", minimumQuantity: 3, description: "Antes" });
    const res = await fx.request().put(`/api/materials/${m.id}`).send({ version: m.version, name: `${fx.prefix} Parcial`, categoryId: fx.category.id, description: "" });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.unit, "ROLO");
    assert.equal(res.body.data.minimumQuantity, 3);
    assert.equal(res.body.data.description, null);
  });

  test("rejeita alteração de saldo e não altera o saldo", async () => {
    const m = await fx.create({ name: `${fx.prefix} Saldo protegido`, currentQuantity: 5 });
    const res = await fx.request().put(`/api/materials/${m.id}`).send({ version: m.version, name: `${fx.prefix} Saldo protegido`, categoryId: fx.category.id, currentQuantity: 999 });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.some((e) => e.field === "currentQuantity"));
    assert.equal(await fx.balanceOf(m.id), 5);
  });

  test("retorna 404 ao editar material inexistente", async () => {
    const res = await fx.request().put("/api/materials/999999").send({ version: 1, name: `${fx.prefix} X1`, categoryId: fx.category.id });
    assert.equal(res.status, 404);
  });

  test("retorna 400 com dados inválidos e não altera o registro", async () => {
    const m = await fx.create({ name: `${fx.prefix} Intacto` });
    const res = await fx.request().put(`/api/materials/${m.id}`).send({ version: m.version, name: "", categoryId: fx.category.id, minimumQuantity: -1 });
    assert.equal(res.status, 400);
    const saved = await prisma.material.findUnique({ where: { id: m.id } });
    assert.equal(saved.name, `${fx.prefix} Intacto`);
    assert.equal(saved.minimumQuantity, 4);
  });

  test("retorna 400 para categoria inexistente", async () => {
    const m = await fx.create({ name: `${fx.prefix} Cat inválida` });
    const res = await fx.request().put(`/api/materials/${m.id}`).send({ version: m.version, name: m.name, categoryId: 999999 });
    assert.equal(res.status, 400);
  });

  test("editar mantendo o próprio nome não conta como duplicado", async () => {
    const m = await fx.create({ name: `${fx.prefix} Mesmo nome` });
    const res = await fx.request().put(`/api/materials/${m.id}`).send({ version: m.version, name: m.name, categoryId: fx.category.id, minimumQuantity: 1 });
    assert.equal(res.status, 200);
  });
});

describe("Duplicidade (TACO-007)", () => {
  test("rejeita nome repetido na mesma categoria, sem diferenciar maiúsculas", async () => {
    await fx.create({ name: `${fx.prefix} Cabo Duplicado` });
    const res = await fx.request().post("/api/materials").send(fx.body({ name: `${fx.prefix.toUpperCase()} CABO DUPLICADO` }));
    assert.equal(res.status, 409);
    assert.equal(res.body.errors[0].field, "name");
  });

  test("aceita o mesmo nome em outra categoria", async () => {
    await fx.create({ name: `${fx.prefix} Cabo Outra Cat` });
    const res = await fx.request().post("/api/materials").send(fx.body({ name: `${fx.prefix} Cabo Outra Cat`, categoryId: fx.otherCategory.id }));
    assert.equal(res.status, 201);
  });

  test("a edição não pode criar duplicidade", async () => {
    await fx.create({ name: `${fx.prefix} Alvo` });
    const other = await fx.create({ name: `${fx.prefix} Outro` });
    const res = await fx.request().put(`/api/materials/${other.id}`).send({ version: other.version, name: `${fx.prefix} alvo`, categoryId: fx.category.id });
    assert.equal(res.status, 409);
  });

  test("cadastros simultâneos do mesmo nome: apenas um é aceito (índice único no banco)", async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, () => fx.request().post("/api/materials").send(fx.body({ name: `${fx.prefix} Corrida`, currentQuantity: 1 }))),
    );
    const statuses = results.map((r) => r.status).sort();
    assert.deepEqual(statuses, [201, 409, 409, 409, 409, 409]);
    assert.equal(await prisma.material.count({ where: { name: `${fx.prefix} Corrida` } }), 1);
  });

  test("nome de material arquivado pode ser reutilizado", async () => {
    const old = await fx.create({ name: `${fx.prefix} Reuso` });
    assert.equal((await fx.request().patch(`/api/materials/${old.id}/archive`)).status, 200);
    const res = await fx.request().post("/api/materials").send(fx.body({ name: `${fx.prefix} Reuso` }));
    assert.equal(res.status, 201);
  });
});

describe("Filtros e ordenação (TACO-005)", () => {
  let ok, low, out, other;
  before(async () => {
    ok = await fx.create({ name: `${fx.prefix} F-ok`, currentQuantity: 20, minimumQuantity: 5 });
    low = await fx.create({ name: `${fx.prefix} F-baixo`, currentQuantity: 5, minimumQuantity: 5 });
    out = await fx.create({ name: `${fx.prefix} F-zero`, currentQuantity: 0, minimumQuantity: 5 });
    other = await fx.create({ name: `${fx.prefix} F-outra`, currentQuantity: 2, minimumQuantity: 1, categoryId: fx.otherCategory.id });
  });
  const ids = (res) => res.body.data.map((m) => m.id);
  const list = (query) => fx.request().get("/api/materials").query({ search: `${fx.prefix} F-`, ...query });

  test("filtra por categoria", async () => {
    const res = await list({ categoryId: fx.otherCategory.id });
    assert.deepEqual(ids(res), [other.id]);
  });

  test("filtra por situação LOW, OUT e OK", async () => {
    assert.deepEqual(ids(await list({ status: "LOW" })), [low.id]);
    assert.deepEqual(ids(await list({ status: "OUT" })), [out.id]);
    assert.deepEqual(ids(await list({ status: "OK" })).sort(), [ok.id, other.id].sort());
  });

  test("combina busca, categoria e situação", async () => {
    const res = await list({ categoryId: fx.category.id, status: "LOW", search: `${fx.prefix} F-baixo` });
    assert.deepEqual(ids(res), [low.id]);
  });

  test("ordena por quantidade e por nome, ascendente e descendente", async () => {
    assert.deepEqual(ids(await list({ sortBy: "quantity", order: "asc" })), [out.id, other.id, low.id, ok.id]);
    assert.deepEqual(ids(await list({ sortBy: "quantity", order: "desc" })), [ok.id, low.id, other.id, out.id]);
    const byName = (await list({ sortBy: "name", order: "asc" })).body.data.map((m) => m.name);
    assert.deepEqual(byName, [...byName].sort());
  });

  test("ordena por data de cadastro (mais recente primeiro)", async () => {
    assert.equal((await list({ sortBy: "createdAt", order: "desc" })).body.data[0].id, other.id);
  });

  test("parâmetros inválidos retornam 400", async () => {
    for (const query of [{ status: "XYZ" }, { sortBy: "preco" }, { order: "up" }, { categoryId: "abc" }]) {
      assert.equal((await list(query)).status, 400, JSON.stringify(query));
    }
  });
});

describe("PATCH /api/materials/:id/archive — arquivamento (TACO-011)", () => {
  test("esconde da listagem e preserva o histórico e o registro", async () => {
    const m = await fx.create({ name: `${fx.prefix} Arquivar`, currentQuantity: 4 });
    const res = await fx.request().patch(`/api/materials/${m.id}/archive`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.active, false);

    const list = await fx.request().get("/api/materials").query({ search: "Arquivar" });
    assert.ok(!list.body.data.some((x) => x.id === m.id));
    assert.equal((await prisma.material.findUnique({ where: { id: m.id } })).active, false);
    assert.equal(await prisma.stockMovement.count({ where: { materialId: m.id } }), 1);
  });

  test("não entra nos totais do dashboard", async () => {
    const before = (await fx.request().get("/api/dashboard/summary")).body.data.totalMaterials;
    const m = await fx.create({ name: `${fx.prefix} Dash arquivo` });
    assert.equal((await fx.request().get("/api/dashboard/summary")).body.data.totalMaterials, before + 1);
    await fx.request().patch(`/api/materials/${m.id}/archive`);
    assert.equal((await fx.request().get("/api/dashboard/summary")).body.data.totalMaterials, before);
  });

  test("retorna 404 para inexistente e para já arquivado; editar arquivado também é 404", async () => {
    const m = await fx.create({ name: `${fx.prefix} Arquivar duas vezes` });
    assert.equal((await fx.request().patch(`/api/materials/${m.id}/archive`)).status, 200);
    assert.equal((await fx.request().patch(`/api/materials/${m.id}/archive`)).status, 404);
    assert.equal((await fx.request().patch("/api/materials/999999/archive")).status, 404);
    const edit = await fx.request().put(`/api/materials/${m.id}`).send({ version: m.version, name: `${fx.prefix} Novo nome`, categoryId: fx.category.id });
    assert.equal(edit.status, 404);
  });

  test("não existe exclusão física pela API", async () => {
    const m = await fx.create({ name: `${fx.prefix} Sem delete` });
    assert.equal((await fx.request().delete(`/api/materials/${m.id}`)).status, 404);
    assert.ok(await prisma.material.findUnique({ where: { id: m.id } }));
  });
});
