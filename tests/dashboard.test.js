// AI-IMPLEMENTED
// Indicadores do dashboard e gráfico de entradas/saídas por período (TACO-008).
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const { createFixtures } = require("./helpers/fixtures");
const { dayKey } = require("../src/utils/dateUtils");

const fx = createFixtures("__teste_dash__");
const { prisma } = fx;

before(() => fx.setup());
after(() => fx.cleanup());

describe("GET /api/dashboard/summary", () => {
  test("totais batem com o banco e com a regra de situação do estoque", async () => {
    await fx.create({ name: `${fx.prefix} ok`, currentQuantity: 10, minimumQuantity: 2 });
    await fx.create({ name: `${fx.prefix} baixo`, currentQuantity: 2, minimumQuantity: 2 });
    await fx.create({ name: `${fx.prefix} zero`, currentQuantity: 0, minimumQuantity: 2 });

    const d = (await fx.request().get("/api/dashboard/summary")).body.data;
    const active = await prisma.material.findMany({ where: { active: true } });
    assert.equal(d.totalMaterials, active.length);
    assert.equal(d.outOfStock, active.filter((m) => m.currentQuantity === 0).length);
    assert.equal(d.lowStock, active.filter((m) => m.currentQuantity > 0 && m.currentQuantity <= m.minimumQuantity).length);
    assert.equal(d.materialsByCategory.reduce((sum, c) => sum + c.total, 0), d.totalMaterials);
    assert.ok(d.recentMovements.length <= 5);
  });
});

describe("GET /api/dashboard/movements-by-period", () => {
  test("devolve um ponto por dia, com zeros, terminando hoje", async () => {
    const res = await fx.request().get("/api/dashboard/movements-by-period").query({ days: 7 });
    assert.equal(res.status, 200);
    const { series, days } = res.body.data;
    assert.equal(days, 7);
    assert.equal(series.length, 7);
    assert.equal(series.at(-1).date, dayKey(new Date()));
    const dates = series.map((s) => s.date);
    assert.deepEqual(dates, [...dates].sort());
    assert.equal(new Set(dates).size, 7);
  });

  test("soma exatamente as movimentações registradas hoje", async () => {
    const get = async () => (await fx.request().get("/api/dashboard/movements-by-period").query({ days: 3 })).body.data.series.at(-1);
    const before = await get();
    const m = await fx.create({ name: `${fx.prefix} Gráfico`, currentQuantity: 0 });
    await fx.request().post("/api/movements").send({ materialId: m.id, type: "ENTRADA", quantity: 12 });
    await fx.request().post("/api/movements").send({ materialId: m.id, type: "SAIDA", quantity: 5 });
    await fx.request().post("/api/movements").send({ materialId: m.id, type: "SAIDA", quantity: 100 }); // recusada: não conta
    const after = await get();
    assert.equal(after.entradas - before.entradas, 12);
    assert.equal(after.saidas - before.saidas, 5);
  });

  test("totais do período conferem com a soma da série", async () => {
    const { data } = (await fx.request().get("/api/dashboard/movements-by-period").query({ days: 30 })).body;
    assert.equal(data.totalEntradas, data.series.reduce((s, d) => s + d.entradas, 0));
    assert.equal(data.totalSaidas, data.series.reduce((s, d) => s + d.saidas, 0));
  });

  test("usa 30 dias por padrão e rejeita valores inválidos", async () => {
    assert.equal((await fx.request().get("/api/dashboard/movements-by-period")).body.data.series.length, 30);
    for (const days of ["0", "366", "abc", "1.5"]) {
      assert.equal((await fx.request().get("/api/dashboard/movements-by-period").query({ days })).status, 400, days);
    }
  });
});
