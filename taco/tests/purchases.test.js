// Acompanhamento de compras: dias decorridos, fluxo de status e recebimento com entrada única no estoque.
require("./helpers/testEnv");
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
const { daysBetween } = require("../src/services/purchaseService");
const { dayKey } = require("../src/utils/dateUtils");
const { cleanupByPrefix } = require("./helpers/cleanup");
const { createTestUser, authed, bearer } = require("./helpers/auth");

const PREFIX = "__teste_compra__";
let category;
let adminToken;
let brunoToken;
const api = () => authed(app, adminToken);
// Data "AAAA-MM-DD" de n dias atrás, no fuso da aplicação (o mesmo critério da API).
const isoDaysAgo = (n) => dayKey(new Date(Date.now() - n * 86_400_000));
const newMaterial = (q = 0) =>
  prisma.material.create({ data: { name: `${PREFIX} ${Math.random().toString(36).slice(2)}`, categoryId: category.id, currentQuantity: q } });

before(async () => {
  adminToken = (await createTestUser(PREFIX, "ADMIN", "Administrador")).token;
  brunoToken = (await createTestUser(PREFIX, "ESTOQUISTA", "Bruno")).token;
  category = await prisma.category.upsert({ where: { name: `${PREFIX} Cat` }, update: {}, create: { name: `${PREFIX} Cat` } });
});
after(async () => {
  await cleanupByPrefix(prisma, PREFIX);
  await prisma.$disconnect();
});

describe("cálculo de dias", () => {
  test("daysBetween conta dias de calendário", () => {
    // 15:00Z = 12:00 em São Paulo (mesmo dia); 01:00Z ainda é o dia anterior em São Paulo.
    assert.equal(daysBetween(new Date("2026-11-10T00:00:00Z"), new Date("2026-11-25T15:00:00Z")), 15);
    assert.equal(daysBetween(new Date("2026-11-25T00:00:00Z"), new Date("2026-11-25T15:00:00Z")), 0);
    assert.equal(daysBetween(new Date("2026-11-10T00:00:00Z"), new Date("2026-11-25T01:00:00Z")), 14);
  });
});

describe("compras", () => {
  test("cria a compra e calcula os dias decorridos", async () => {
    const m = await newMaterial();
    const res = await api().post("/api/purchases").send({ materialId: m.id, quantity: 50, requestedBy: "Ana", requestedAt: isoDaysAgo(12), supplier: "Forn X" });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, "SOLICITADA");
    assert.equal(res.body.data.elapsedDays, 12);
    assert.equal(res.body.data.statusLog.length, 1);
  });

  test("valida dados (quantidade, data futura, previsão anterior à solicitação)", async () => {
    const m = await newMaterial();
    const base = { materialId: m.id, quantity: 5, requestedBy: "Ana" };
    assert.equal((await api().post("/api/purchases").send({ ...base, quantity: 0 })).status, 400);
    assert.equal((await api().post("/api/purchases").send({ ...base, requestedAt: "2999-01-01" })).status, 400);
    assert.equal((await api().post("/api/purchases").send({ ...base, requestedAt: isoDaysAgo(3), expectedDelivery: isoDaysAgo(5) })).status, 400);
    assert.equal((await api().post("/api/purchases").send({ ...base, requestedBy: "" })).status, 400);
  });

  test("fluxo de status, histórico de alterações e transições inválidas", async () => {
    const m = await newMaterial();
    const c = await api().post("/api/purchases").send({ materialId: m.id, quantity: 5, requestedBy: "Ana" });
    const id = c.body.data.id;
    assert.equal((await api().patch(`/api/purchases/${id}/status`).send({ status: "EM_ANDAMENTO" })).status, 200);
    assert.equal((await api().patch(`/api/purchases/${id}/status`).send({ status: "SOLICITADA" })).status, 409);
    assert.equal((await api().patch(`/api/purchases/${id}/status`).send({ status: "RECEBIDA" })).status, 400);
    const aguard = await api().patch(`/api/purchases/${id}/status`).send({ status: "AGUARDANDO_ENTREGA", expectedDelivery: "2099-01-01" });
    assert.equal(aguard.body.data.statusLog.length, 3);
    assert.equal(aguard.body.data.expectedDelivery, "2099-01-01");
  });

  test("recebimento dá entrada no estoque UMA vez só", async () => {
    const m = await newMaterial(5);
    const c = await api().post("/api/purchases").send({ materialId: m.id, quantity: 20, requestedBy: "Ana" });
    const id = c.body.data.id;
    const rs = await Promise.all([1, 2, 3].map(() => api().post(`/api/purchases/${id}/receive`).set(bearer(brunoToken)).send({})));
    assert.equal(rs.filter((r) => r.status === 200).length, 1);
    assert.equal(rs.filter((r) => r.status === 409).length, 2);
    assert.equal((await prisma.material.findUnique({ where: { id: m.id } })).currentQuantity, 25);
    const got = await api().get(`/api/purchases/${id}`);
    assert.equal(got.body.data.status, "RECEBIDA");
    assert.equal(got.body.data.receivedBy, "Bruno");
    assert.equal(await prisma.stockMovement.count({ where: { materialId: m.id, type: "ENTRADA" } }), 1);
    assert.equal(await prisma.historyEvent.count({ where: { materialId: m.id, kind: "RECEBIMENTO_COMPRA" } }), 1);
  });

  test("recebimento parcial/diferente usa a quantidade informada; cancelada não pode ser recebida", async () => {
    const m = await newMaterial(0);
    const a = await api().post("/api/purchases").send({ materialId: m.id, quantity: 20, requestedBy: "Ana" });
    await api().post(`/api/purchases/${a.body.data.id}/receive`).send({ quantity: 15 });
    assert.equal((await prisma.material.findUnique({ where: { id: m.id } })).currentQuantity, 15);
    const b = await api().post("/api/purchases").send({ materialId: m.id, quantity: 9, requestedBy: "Ana" });
    await api().patch(`/api/purchases/${b.body.data.id}/status`).send({ status: "CANCELADA" });
    assert.equal((await api().post(`/api/purchases/${b.body.data.id}/receive`).send({})).status, 409);
    assert.equal((await prisma.material.findUnique({ where: { id: m.id } })).currentQuantity, 15);
  });

  test("filtros por status, material e período", async () => {
    const m = await newMaterial();
    await api().post("/api/purchases").send({ materialId: m.id, quantity: 1, requestedBy: "A", requestedAt: isoDaysAgo(10) });
    const p2 = await api().post("/api/purchases").send({ materialId: m.id, quantity: 1, requestedBy: "A", requestedAt: isoDaysAgo(1) });
    await api().patch(`/api/purchases/${p2.body.data.id}/status`).send({ status: "EM_ANDAMENTO" });
    const q = async (qs) => (await api().get(`/api/purchases?materialId=${m.id}&${qs}`)).body.data;
    assert.equal((await q("status=EM_ANDAMENTO")).length, 1);
    assert.equal((await q(`from=${isoDaysAgo(5)}`)).length, 1);
    assert.equal((await q(`to=${isoDaysAgo(5)}`)).length, 1);
    assert.equal((await api().get("/api/purchases?status=X")).status, 400);
  });
});
