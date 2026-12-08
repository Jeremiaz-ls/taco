// AI-IMPLEMENTED
// Entradas e saídas (TACO-006): saldo, histórico, validações, transação e concorrência.
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const { createFixtures } = require("./helpers/fixtures");

const fx = createFixtures("__teste_mov__");
const { prisma } = fx;

before(() => fx.setup());
after(() => fx.cleanup());

const post = (body) => fx.request().post("/api/movements").send(body);
const movementCount = (materialId) => prisma.stockMovement.count({ where: { materialId } });

describe("POST /api/movements — regras de saldo", () => {
  test("entrada aumenta o saldo e grava a movimentação", async () => {
    const m = await fx.create({ name: `${fx.prefix} Entrada`, currentQuantity: 5 });
    const res = await post({ materialId: m.id, type: "ENTRADA", quantity: 3, note: "  Compra NF 123  " });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.type, "ENTRADA");
    assert.equal(res.body.data.note, "Compra NF 123");
    assert.equal(res.body.material.currentQuantity, 8);
    assert.equal(await fx.balanceOf(m.id), 8);
    assert.equal(await movementCount(m.id), 2); // saldo inicial + entrada
  });

  test("saída diminui o saldo e grava a movimentação", async () => {
    const m = await fx.create({ name: `${fx.prefix} Saída`, currentQuantity: 10 });
    const res = await post({ materialId: m.id, type: "SAIDA", quantity: 4 });
    assert.equal(res.status, 201);
    assert.equal(res.body.material.currentQuantity, 6);
    assert.equal(await fx.balanceOf(m.id), 6);
    const saved = await prisma.stockMovement.findUnique({ where: { id: res.body.data.id } });
    assert.equal(saved.type, "SAIDA");
    assert.equal(saved.quantity, 4);
  });

  test("saída exatamente igual ao saldo é permitida e zera o estoque", async () => {
    const m = await fx.create({ name: `${fx.prefix} Zera`, currentQuantity: 3 });
    const res = await post({ materialId: m.id, type: "SAIDA", quantity: 3 });
    assert.equal(res.status, 201);
    assert.equal(res.body.material.stockStatus, "OUT");
  });

  test("saída maior que o saldo retorna 400 e não altera nada", async () => {
    const m = await fx.create({ name: `${fx.prefix} Insuficiente`, currentQuantity: 2 });
    const res = await post({ materialId: m.id, type: "SAIDA", quantity: 3 });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].field, "quantity");
    assert.match(res.body.errors[0].message, /insuficiente/i);
    assert.equal(await fx.balanceOf(m.id), 2);
    assert.equal(await movementCount(m.id), 1); // só o saldo inicial
  });

  for (const [label, quantity] of [["zero", 0], ["negativa", -1], ["decimal", 1.5], ["texto", "abc"], ["enorme", 2_000_000]]) {
    test(`quantidade ${label} é rejeitada sem alterar o saldo`, async () => {
      const m = await fx.create({ name: `${fx.prefix} Qtd ${label}`, currentQuantity: 5 });
      const res = await post({ materialId: m.id, type: "ENTRADA", quantity });
      assert.equal(res.status, 400);
      assert.ok(res.body.errors.some((e) => e.field === "quantity"));
      assert.equal(await fx.balanceOf(m.id), 5);
    });
  }

  test("rejeita tipo inválido, material ausente e observação longa", async () => {
    const m = await fx.create({ name: `${fx.prefix} Campos`, currentQuantity: 5 });
    // "TRANSFERENCIA" não existe: tipos válidos são ENTRADA, SAIDA e AJUSTE (ajuste foi adicionado na consolidação).
    const res = await post({ type: "TRANSFERENCIA", quantity: 1, note: "x".repeat(301) });
    assert.equal(res.status, 400);
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ["materialId", "note", "type"]);
    assert.equal(await fx.balanceOf(m.id), 5);
  });

  test("material inexistente retorna 404", async () => {
    assert.equal((await post({ materialId: 999999, type: "ENTRADA", quantity: 1 })).status, 404);
  });

  test("material arquivado não aceita movimentação (409) e o saldo fica intacto", async () => {
    const m = await fx.create({ name: `${fx.prefix} Arquivado`, currentQuantity: 5 });
    await fx.request().patch(`/api/materials/${m.id}/archive`);
    assert.equal((await post({ materialId: m.id, type: "ENTRADA", quantity: 1 })).status, 409);
    assert.equal((await post({ materialId: m.id, type: "SAIDA", quantity: 1 })).status, 409);
    assert.equal(await fx.balanceOf(m.id), 5);
  });

  test("entrada que ultrapassa o saldo máximo é rejeitada", async () => {
    const m = await fx.create({ name: `${fx.prefix} Máximo`, currentQuantity: 0 });
    await prisma.material.update({ where: { id: m.id }, data: { currentQuantity: 999_999_999 } });
    const res = await post({ materialId: m.id, type: "ENTRADA", quantity: 5 });
    assert.equal(res.status, 400);
    assert.equal(await fx.balanceOf(m.id), 999_999_999);
  });
});

describe("Consistência", () => {
  test("o saldo é sempre a soma das movimentações (entradas − saídas)", async () => {
    const m = await fx.create({ name: `${fx.prefix} Soma`, currentQuantity: 10 });
    for (const [type, quantity] of [["SAIDA", 3], ["ENTRADA", 8], ["SAIDA", 5], ["SAIDA", 20 /* recusada */], ["ENTRADA", 1]]) {
      await post({ materialId: m.id, type, quantity });
    }
    const movements = await prisma.stockMovement.findMany({ where: { materialId: m.id } });
    const sum = movements.reduce((acc, mv) => acc + (mv.type === "ENTRADA" ? mv.quantity : -mv.quantity), 0);
    assert.equal(sum, 11);
    assert.equal(await fx.balanceOf(m.id), 11);
  });

  test("falha ao gravar a movimentação desfaz a atualização do saldo (mesma transação)", async () => {
    const m = await fx.create({ name: `${fx.prefix} Rollback`, currentQuantity: 10 });
    // Falha REAL do banco: um gatilho temporário recusa a gravação da movimentação com esta
    // observação. Nesse momento o saldo já foi atualizado dentro da transação — se as duas
    // operações não estivessem juntas, o saldo ficaria alterado sem histórico.
    await prisma.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION taco_teste_falha() RETURNS trigger AS $$
      BEGIN
        IF NEW."note" = 'FALHA_TESTE' THEN RAISE EXCEPTION 'falha simulada pelo teste'; END IF;
        RETURN NEW;
      END; $$ LANGUAGE plpgsql`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER taco_teste_falha_trg BEFORE INSERT ON "StockMovement" FOR EACH ROW EXECUTE FUNCTION taco_teste_falha()`);
    try {
      const res = await post({ materialId: m.id, type: "SAIDA", quantity: 4, note: "FALHA_TESTE" });
      assert.equal(res.status, 500);
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS taco_teste_falha_trg ON "StockMovement"`);
      await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS taco_teste_falha()`);
    }
    assert.equal(await fx.balanceOf(m.id), 10, "o saldo deveria ter voltado ao valor original");
    assert.equal(await movementCount(m.id), 1, "a movimentação não deveria ter sido gravada");
    // Depois que a falha some, a mesma operação funciona normalmente.
    assert.equal((await post({ materialId: m.id, type: "SAIDA", quantity: 4 })).status, 201);
    assert.equal(await fx.balanceOf(m.id), 6);
  });

  test("movimentações não podem ser alteradas ou apagadas pela API", async () => {
    const m = await fx.create({ name: `${fx.prefix} Imutável`, currentQuantity: 2 });
    const mv = await prisma.stockMovement.findFirst({ where: { materialId: m.id } });
    assert.equal((await fx.request().put(`/api/movements/${mv.id}`).send({ quantity: 99 })).status, 404);
    assert.equal((await fx.request().delete(`/api/movements/${mv.id}`)).status, 404);
  });
});

describe("Concorrência", () => {
  test("10 saídas simultâneas de 1 unidade com saldo 5: exatamente 5 passam e o saldo termina em 0", async () => {
    const m = await fx.create({ name: `${fx.prefix} Concorrência A`, currentQuantity: 5 });
    const results = await Promise.all(Array.from({ length: 10 }, () => post({ materialId: m.id, type: "SAIDA", quantity: 1 })));
    assert.equal(results.filter((r) => r.status === 201).length, 5);
    assert.equal(results.filter((r) => r.status === 400).length, 5);
    assert.equal(await fx.balanceOf(m.id), 0);
    assert.equal(await prisma.stockMovement.count({ where: { materialId: m.id, type: "SAIDA" } }), 5);
  });

  test("duas saídas de 4 com saldo 5: só uma é aceita", async () => {
    const m = await fx.create({ name: `${fx.prefix} Concorrência B`, currentQuantity: 5 });
    const results = await Promise.all([post({ materialId: m.id, type: "SAIDA", quantity: 4 }), post({ materialId: m.id, type: "SAIDA", quantity: 4 })]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 400]);
    assert.equal(await fx.balanceOf(m.id), 1);
  });

  test("entradas e saídas simultâneas mantêm o saldo exato", async () => {
    const m = await fx.create({ name: `${fx.prefix} Concorrência C`, currentQuantity: 50 });
    const jobs = [
      ...Array.from({ length: 10 }, () => post({ materialId: m.id, type: "ENTRADA", quantity: 2 })),
      ...Array.from({ length: 10 }, () => post({ materialId: m.id, type: "SAIDA", quantity: 3 })),
    ];
    const results = await Promise.all(jobs);
    assert.ok(results.every((r) => r.status === 201));
    assert.equal(await fx.balanceOf(m.id), 50 + 20 - 30);
  });
});

describe("GET /api/movements — histórico e filtros (TACO-009)", () => {
  let a, b;
  before(async () => {
    a = await fx.create({ name: `${fx.prefix} Hist A`, currentQuantity: 10 });
    b = await fx.create({ name: `${fx.prefix} Hist B`, currentQuantity: 10 });
    await post({ materialId: a.id, type: "SAIDA", quantity: 2 });
    await post({ materialId: b.id, type: "SAIDA", quantity: 1 });
  });
  const get = (query) => fx.request().get("/api/movements").query(query);

  test("lista as mais recentes primeiro, com o material", async () => {
    const res = await get({ limit: 4 });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 4);
    const dates = res.body.data.map((x) => new Date(x.createdAt).getTime());
    assert.deepEqual(dates, [...dates].sort((x, y) => y - x));
    assert.ok(res.body.data[0].material.name);
  });

  test("filtra por material e por tipo", async () => {
    const byMaterial = await get({ materialId: a.id });
    assert.ok(byMaterial.body.data.every((x) => x.material.id === a.id));
    assert.equal(byMaterial.body.data.length, 2);
    const saidas = await get({ materialId: a.id, type: "SAIDA" });
    assert.equal(saidas.body.data.length, 1);
    assert.equal(saidas.body.data[0].quantity, 2);
  });

  test("filtra por período (datas inclusivas, no fuso da aplicação)", async () => {
    const { dayKey } = require("../src/utils/dateUtils");
    const today = dayKey(new Date());
    assert.equal((await get({ materialId: a.id, from: today, to: today })).body.data.length, 2);
    assert.equal((await get({ materialId: a.id, to: "2000-01-01" })).body.data.length, 0);
    assert.equal((await get({ materialId: a.id, from: "2999-01-01" })).body.data.length, 0);
  });

  test("parâmetros inválidos retornam 400", async () => {
    for (const query of [{ type: "X" }, { from: "ontem" }, { to: "2026-13-40" }, { materialId: "abc" }, { from: "2026-02-10", to: "2026-02-01" }, { limit: "0" }]) {
      assert.equal((await get(query)).status, 400, JSON.stringify(query));
    }
  });
});
