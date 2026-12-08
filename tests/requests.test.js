// Retiradas, solicitações antecipadas, locais, entradas/ajustes e histórico (PostgreSQL real, banco taco_test).
require("./helpers/testEnv");
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
const { cleanupByPrefix } = require("./helpers/cleanup");
const { createTestUser, authed } = require("./helpers/auth");

const PREFIX = "__teste_req__";
let category;
const tokens = {};
const api = () => authed(app, tokens.admin);
const as = (name) => ({ Authorization: `Bearer ${tokens[name]}` });

async function newMaterial(quantity, name = `${PREFIX} Conector ${Math.random().toString(36).slice(2)}`) {
  return prisma.material.create({ data: { name, categoryId: category.id, currentQuantity: quantity, minimumQuantity: 1 } });
}
const fresh = (id) => prisma.material.findUnique({ where: { id } });
const body = (materialId, quantity, extra = {}) => ({
  materialId, quantity, collaborator: "Maria", requester: "João", location: "PCM", ...extra,
});

before(async () => {
  tokens.admin = (await createTestUser(PREFIX, "ADMIN", "Administrador")).token;
  tokens.Ana = (await createTestUser(PREFIX, "ADMIN", "Ana")).token;
  tokens.Bruno = (await createTestUser(PREFIX, "ESTOQUISTA", "Bruno")).token;
  category = await prisma.category.upsert({ where: { name: `${PREFIX} Cat` }, update: {}, create: { name: `${PREFIX} Cat` } });
});
after(async () => {
  await cleanupByPrefix(prisma, PREFIX);
  await prisma.$disconnect();
});

describe("Solicitação antecipada", () => {
  test("cria PENDENTE, compromete a quantidade e NÃO baixa o saldo físico", async () => {
    const m = await newMaterial(30);
    const res = await api().post("/api/requests").set(as("Ana")).send(body(m.id, 20, { expectedDate: "2099-01-01" }));
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, "PENDENTE");
    assert.equal(res.body.data.createdByName, "Ana");
    const after = await fresh(m.id);
    assert.equal(after.currentQuantity, 30);
    assert.equal(after.reservedQuantity, 20);
  });

  test("duas solicitações não comprometem a mesma quantidade", async () => {
    const m = await newMaterial(10);
    const a = await api().post("/api/requests").send(body(m.id, 8));
    const b = await api().post("/api/requests").send(body(m.id, 5));
    assert.equal(a.status, 201);
    assert.equal(b.status, 409);
    assert.equal((await fresh(m.id)).reservedQuantity, 8);
  });

  test("solicitações simultâneas nunca ultrapassam o disponível", async () => {
    const m = await newMaterial(10);
    const results = await Promise.all(Array.from({ length: 6 }, () => api().post("/api/requests").send(body(m.id, 4))));
    const ok = results.filter((r) => r.status === 201).length;
    assert.equal(ok, 2);
    const row = await fresh(m.id);
    assert.equal(row.reservedQuantity, 8);
    assert.ok(row.reservedQuantity <= row.currentQuantity);
  });

  test("confirmar baixa o saldo, libera o comprometido e registra quem confirmou", async () => {
    const m = await newMaterial(30);
    const created = await api().post("/api/requests").set(as("Ana")).send(body(m.id, 20));
    const res = await api().post(`/api/requests/${created.body.data.id}/confirm`).set(as("Bruno")).send();
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, "CONCLUIDA");
    assert.equal(res.body.data.confirmedByName, "Bruno");
    const row = await fresh(m.id);
    assert.equal(row.currentQuantity, 10);
    assert.equal(row.reservedQuantity, 0);
    const mov = await prisma.stockMovement.findMany({ where: { materialId: m.id, type: "SAIDA" } });
    assert.equal(mov.length, 1);
  });

  test("não permite baixa duplicada (confirmações em sequência e simultâneas)", async () => {
    const m = await newMaterial(30);
    const created = await api().post("/api/requests").send(body(m.id, 20));
    const id = created.body.data.id;
    const rs = await Promise.all([1, 2, 3].map(() => api().post(`/api/requests/${id}/confirm`).send()));
    assert.equal(rs.filter((r) => r.status === 200).length, 1);
    assert.equal(rs.filter((r) => r.status === 409).length, 2);
    const again = await api().post(`/api/requests/${id}/confirm`).send();
    assert.equal(again.status, 409);
    assert.equal((await fresh(m.id)).currentQuantity, 10);
  });

  test("cancelar libera a quantidade comprometida e não altera o saldo físico", async () => {
    const m = await newMaterial(10);
    const created = await api().post("/api/requests").send(body(m.id, 10));
    const res = await api().post(`/api/requests/${created.body.data.id}/cancel`).set(as("Ana")).send({ reason: "Atividade cancelada" });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, "CANCELADA");
    const row = await fresh(m.id);
    assert.equal(row.reservedQuantity, 0);
    assert.equal(row.currentQuantity, 10);
    // a quantidade liberada pode ser solicitada de novo
    assert.equal((await api().post("/api/requests").send(body(m.id, 10))).status, 201);
    // cancelada não pode ser confirmada nem cancelada de novo
    assert.equal((await api().post(`/api/requests/${created.body.data.id}/confirm`).send()).status, 409);
    assert.equal((await api().post(`/api/requests/${created.body.data.id}/cancel`).send()).status, 409);
  });
});

describe("Retirada imediata", () => {
  test("baixa na hora, registra CONCLUIDA e respeita a quantidade comprometida", async () => {
    const m = await newMaterial(10);
    await api().post("/api/requests").send(body(m.id, 6)); // 6 comprometidos
    const blocked = await api().post("/api/withdrawals").send(body(m.id, 5)); // só 4 livres
    assert.equal(blocked.status, 409);
    const ok = await api().post("/api/withdrawals").set(as("Bruno")).send(body(m.id, 4));
    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.status, "CONCLUIDA");
    assert.equal(ok.body.data.mode, "IMEDIATA");
    const row = await fresh(m.id);
    assert.equal(row.currentQuantity, 6);
    assert.equal(row.reservedQuantity, 6);
  });

  test("bloqueia quantidade acima do saldo sem alterar nada (estoque nunca negativo)", async () => {
    const m = await newMaterial(3);
    const res = await api().post("/api/withdrawals").send(body(m.id, 4));
    assert.equal(res.status, 409);
    assert.equal((await fresh(m.id)).currentQuantity, 3);
    assert.equal(await prisma.materialRequest.count({ where: { materialId: m.id } }), 0);
  });

  test("retiradas simultâneas nunca deixam o saldo negativo", async () => {
    const m = await newMaterial(5);
    const rs = await Promise.all(Array.from({ length: 8 }, () => api().post("/api/withdrawals").send(body(m.id, 2))));
    assert.equal(rs.filter((r) => r.status === 201).length, 2);
    assert.equal((await fresh(m.id)).currentQuantity, 1);
  });

  test("rejeita quantidade zero, negativa ou não inteira com 400", async () => {
    const m = await newMaterial(5);
    for (const q of [0, -1, 1.5, "abc", null]) {
      const res = await api().post("/api/withdrawals").send(body(m.id, q));
      assert.equal(res.status, 400, `quantidade ${q}`);
    }
    assert.equal((await fresh(m.id)).currentQuantity, 5);
  });

  test("material inexistente retorna 404 (id válido que não existe)", async () => {
    const res = await api().post("/api/withdrawals").send(body(999999999, 1));
    assert.equal(res.status, 404);
  });

  test("id impossível de existir (acima do INTEGER do banco) retorna 400, não 500", async () => {
    const res = await api().post("/api/withdrawals").send(body(2_147_483_648, 1));
    assert.equal(res.status, 400);
  });

  test("o limite de 1.000.000 vale para a quantidade, não para o id do material", async () => {
    const m = await newMaterial(5);
    assert.equal((await api().post("/api/withdrawals").send(body(m.id, 1_000_001))).status, 400);
    assert.equal((await api().post("/api/withdrawals").send(body(1_000_001, 1))).status, 404);
  });
});

describe("Locais de utilização", () => {
  test("lista os locais padronizados", async () => {
    const res = await api().get("/api/locations");
    assert.deepEqual(res.body.data.map((l) => l.value), ["PATRIMONIAL", "PCM", "OUTROS"]);
  });

  test("'Outros' exige o texto e o grava normalizado; predefinidos não aceitam texto livre", async () => {
    const m = await newMaterial(10);
    const missing = await api().post("/api/withdrawals").send(body(m.id, 1, { location: "OUTROS" }));
    assert.equal(missing.status, 400);
    const ok = await api().post("/api/withdrawals").send(body(m.id, 1, { location: "OUTROS", locationOther: "  Serrados   Norte " }));
    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.locationOther, "Serrados Norte");
    assert.equal(ok.body.data.locationLabel, "Outros: Serrados Norte");
    const predefined = await api().post("/api/withdrawals").send(body(m.id, 1, { location: "PCM", locationOther: "xyz" }));
    assert.equal(predefined.status, 201);
    assert.equal(predefined.body.data.locationOther, null);
    assert.equal((await api().post("/api/withdrawals").send(body(m.id, 1, { location: "Patrimonio" }))).status, 400);
  });

  test("o banco recusa 'Outros' sem texto mesmo ignorando a API (CHECK)", async () => {
    const m = await newMaterial(5);
    await assert.rejects(
      prisma.materialRequest.create({ data: { materialId: m.id, quantity: 1, mode: "IMEDIATA", collaborator: "a", requester: "b", location: "OUTROS" } }),
    );
  });
});

describe("Filtros de solicitações", () => {
  test("filtra por status, material, colaborador, local e período", async () => {
    const m = await newMaterial(50);
    const a = await api().post("/api/requests").send(body(m.id, 1, { collaborator: "Zeca Filtro", location: "PATRIMONIAL" }));
    await api().post("/api/requests").send(body(m.id, 1, { collaborator: "Outro", location: "PCM" }));
    await api().post(`/api/requests/${a.body.data.id}/cancel`).send();
    const q = async (qs) => (await api().get(`/api/requests?materialId=${m.id}&${qs}`)).body.data;
    assert.equal((await q("status=CANCELADA")).length, 1);
    assert.equal((await q("status=PENDENTE")).length, 1);
    assert.equal((await q("collaborator=zeca")).length, 1);
    assert.equal((await q("location=PCM")).length, 1);
    assert.equal((await q("from=2000-01-01&to=2000-01-02")).length, 0);
    assert.equal((await api().get("/api/requests?status=XPTO")).status, 400);
  });
});

describe("Entradas, ajustes e histórico", () => {
  test("entrada aumenta o saldo; tipo inválido é rejeitado; ajuste exige motivo", async () => {
    const m = await newMaterial(5);
    const ok = await api().post("/api/movements").set(as("Ana")).send({ materialId: m.id, type: "ENTRADA", quantity: 10 });
    assert.equal(ok.status, 201);
    assert.equal((await fresh(m.id)).currentQuantity, 15);
    assert.equal((await api().post("/api/movements").send({ materialId: m.id, type: "TRANSFERENCIA", quantity: 1 })).status, 400);
    assert.equal((await api().post("/api/movements").send({ materialId: m.id, type: "AJUSTE", direction: "DIMINUIR", quantity: 1 })).status, 400);
    const adj = await api().post("/api/movements").send({ materialId: m.id, type: "AJUSTE", direction: "DIMINUIR", quantity: 2, note: "Contagem" });
    assert.equal(adj.status, 201);
    assert.equal((await fresh(m.id)).currentQuantity, 13);
    const tooMuch = await api().post("/api/movements").send({ materialId: m.id, type: "AJUSTE", direction: "DIMINUIR", quantity: 99, note: "x" });
    assert.equal(tooMuch.status, 400); // contrato de /movements: saldo insuficiente = 400 no campo "quantity"
    assert.equal(tooMuch.body.errors[0].field, "quantity");
  });

  test("saída simples (/movements) respeita a quantidade comprometida e gera evento SAIDA no histórico", async () => {
    const m = await newMaterial(10);
    await api().post("/api/requests").send(body(m.id, 7)); // 7 comprometidos, 3 livres
    const blocked = await api().post("/api/movements").send({ materialId: m.id, type: "SAIDA", quantity: 4 });
    assert.equal(blocked.status, 400);
    assert.match(blocked.body.errors[0].message, /comprometidos/);
    const ok = await api().post("/api/movements").set(as("Bruno")).send({ materialId: m.id, type: "SAIDA", quantity: 3, note: "Troca" });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.material.currentQuantity, 7);
    assert.equal(ok.body.material.availableQuantity, 0);
    const row = await fresh(m.id);
    assert.ok(row.reservedQuantity <= row.currentQuantity);
    const events = (await api().get(`/api/history?materialId=${m.id}&kind=SAIDA`)).body.data;
    assert.equal(events.length, 1);
    assert.equal(events[0].performedBy, "Bruno");
  });

  test("o histórico registra todos os tipos de evento e aceita filtros", async () => {
    const m = await newMaterial(20, `${PREFIX} Hist`);
    await api().post("/api/movements").set(as("Ana")).send({ materialId: m.id, type: "ENTRADA", quantity: 5 });
    const r1 = await api().post("/api/requests").set(as("Ana")).send(body(m.id, 3, { collaborator: "Colab Hist" }));
    await api().post(`/api/requests/${r1.body.data.id}/confirm`).set(as("Bruno")).send();
    const r2 = await api().post("/api/requests").set(as("Ana")).send(body(m.id, 2));
    await api().post(`/api/requests/${r2.body.data.id}/cancel`).set(as("Ana")).send();
    await api().post("/api/withdrawals").set(as("Bruno")).send(body(m.id, 1, { collaborator: "Colab Hist" }));

    const all = (await api().get(`/api/history?materialId=${m.id}`)).body.data;
    const kinds = new Set(all.map((e) => e.kind));
    for (const k of ["ENTRADA", "SOLICITACAO", "CONFIRMACAO_RETIRADA", "CANCELAMENTO", "RETIRADA_IMEDIATA"]) assert.ok(kinds.has(k), k);
    const byKind = (await api().get(`/api/history?materialId=${m.id}&kind=CANCELAMENTO`)).body.data;
    assert.equal(byKind.length, 1);
    // Eventos de "Colab Hist": SOLICITACAO e CONFIRMACAO_RETIRADA da r1 + RETIRADA_IMEDIATA = 3.
    // A r2 (solicitação + cancelamento) usa o colaborador padrão "Maria"; a ENTRADA não tem colaborador.
    const colab = (await api().get(`/api/history?materialId=${m.id}&collaborator=colab hist`)).body.data;
    assert.deepEqual(colab.map((e) => e.kind).sort(), ["CONFIRMACAO_RETIRADA", "RETIRADA_IMEDIATA", "SOLICITACAO"]);
    const maria = (await api().get(`/api/history?materialId=${m.id}&collaborator=maria`)).body.data;
    assert.deepEqual(maria.map((e) => e.kind).sort(), ["CANCELAMENTO", "SOLICITACAO"]);
    // Nenhum evento se perdeu: 1 entrada + 2 da r1 + 2 da r2 + 1 retirada = 6 no total do material.
    assert.equal(all.length, 6);
    assert.ok((await api().get(`/api/history?materialId=${m.id}&performedBy=bruno`)).body.data.length >= 2);
    assert.equal((await api().get(`/api/history?materialId=${m.id}&from=2000-01-01&to=2000-01-02`)).body.data.length, 0);
    assert.equal((await api().get("/api/history?kind=NADA")).status, 400);
  });

  test("não existem rotas para editar ou apagar o histórico", async () => {
    assert.equal((await api().delete("/api/history/1")).status, 404);
    assert.equal((await api().put("/api/history/1").send({})).status, 404);
  });
});
