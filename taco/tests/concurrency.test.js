// Concorrência otimista na edição de materiais: duas pessoas editando o mesmo cadastro nunca
// sobrescrevem uma à outra em silêncio. A regra vale no backend (UPDATE condicional) e no banco (gatilho).
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const { createFixtures } = require("./helpers/fixtures");

const fx = createFixtures("__teste_conc__");
const { prisma } = fx;

before(() => fx.setup());
after(() => fx.cleanup());

const edit = (m, version, name, extra = {}) =>
  fx.request().put(`/api/materials/${m.id}`).send({ version, name, categoryId: fx.category.id, ...extra });

describe("edição com controle de versão", () => {
  test("um material novo começa na versão 1 e cada edição soma 1", async () => {
    const m = await fx.create({ name: `${fx.prefix} Versao Inicial` });
    assert.equal(m.version, 1);
    const first = await edit(m, 1, `${fx.prefix} Versao Inicial A`);
    assert.equal(first.status, 200);
    assert.equal(first.body.data.version, 2);
    const second = await edit(m, 2, `${fx.prefix} Versao Inicial B`);
    assert.equal(second.status, 200);
    assert.equal(second.body.data.version, 3);
  });

  test("o segundo usuário, com a versão desatualizada, recebe 409 e não sobrescreve a alteração mais recente", async () => {
    const m = await fx.create({ name: `${fx.prefix} Disputa` }); // os dois abriram a versão 1
    const first = await edit(m, 1, `${fx.prefix} Disputa — usuário 1`, { minimumQuantity: 11 });
    assert.equal(first.status, 200);

    const second = await edit(m, 1, `${fx.prefix} Disputa — usuário 2`, { minimumQuantity: 22 });
    assert.equal(second.status, 409);
    assert.equal(second.body.code, "VERSION_CONFLICT");
    assert.match(second.body.message, /atualizado por outra pessoa/);
    assert.equal(second.body.errors[0].field, "version");

    const saved = await prisma.material.findUnique({ where: { id: m.id } });
    assert.equal(saved.name, `${fx.prefix} Disputa — usuário 1`);
    assert.equal(saved.minimumQuantity, 11);
    assert.equal(saved.version, 2);

    // depois de recarregar (versão 2), o segundo usuário consegue salvar
    const retry = await edit(m, 2, `${fx.prefix} Disputa — usuário 2`, { minimumQuantity: 22 });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.data.version, 3);
  });

  test("edições SIMULTÂNEAS com a mesma versão: exatamente uma vence, as outras recebem 409", async () => {
    const m = await fx.create({ name: `${fx.prefix} Corrida de Edicao` });
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => edit(m, 1, `${fx.prefix} Corrida de Edicao ${i}`, { minimumQuantity: i + 1 })),
    );
    const ok = results.filter((r) => r.status === 200);
    const conflicts = results.filter((r) => r.status === 409);
    assert.equal(ok.length, 1, JSON.stringify(results.map((r) => r.status)));
    assert.equal(conflicts.length, 5);
    assert.ok(conflicts.every((r) => r.body.code === "VERSION_CONFLICT"));

    const saved = await prisma.material.findUnique({ where: { id: m.id } });
    assert.equal(saved.version, 2); // só uma edição foi aplicada
    assert.equal(saved.name, ok[0].body.data.name);
    assert.equal(saved.minimumQuantity, ok[0].body.data.minimumQuantity);
  });

  test("a versão é obrigatória e precisa ser um inteiro positivo (400)", async () => {
    const m = await fx.create({ name: `${fx.prefix} Sem Versao` });
    for (const version of [undefined, null, 0, -1, 1.5, "abc"]) {
      const res = await fx.request().put(`/api/materials/${m.id}`).send({ version, name: m.name, categoryId: fx.category.id });
      assert.equal(res.status, 400, `version=${version}`);
      assert.ok(res.body.errors.some((e) => e.field === "version"));
    }
  });

  test("movimentar o saldo NÃO invalida uma edição em andamento", async () => {
    const m = await fx.create({ name: `${fx.prefix} Edita e Movimenta`, currentQuantity: 5 });
    const mv = await fx.request().post("/api/movements").send({ materialId: m.id, type: "ENTRADA", quantity: 3 });
    assert.equal(mv.status, 201);
    assert.equal(mv.body.material.version, 1);
    const res = await edit(m, 1, `${fx.prefix} Edita e Movimenta 2`);
    assert.equal(res.status, 200);
    assert.equal(await fx.balanceOf(m.id), 8); // a edição preservou o saldo
  });

  test("a edição não toca no saldo nem no comprometido", async () => {
    const m = await fx.create({ name: `${fx.prefix} Saldo Intacto`, currentQuantity: 10 });
    await fx.request().post("/api/requests").send({ materialId: m.id, quantity: 4, collaborator: "A", requester: "B", location: "PCM" });
    const res = await edit(m, 1, `${fx.prefix} Saldo Intacto 2`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.currentQuantity, 10);
    assert.equal(res.body.data.reservedQuantity, 4);
  });

  test("editar um material arquivado responde 404 (e arquivar também sobe a versão)", async () => {
    const m = await fx.create({ name: `${fx.prefix} Arquivado Concorrente` });
    const archived = await fx.request().patch(`/api/materials/${m.id}/archive`);
    assert.equal(archived.status, 200);
    assert.equal(archived.body.data.version, 2);
    assert.equal((await edit(m, 1, `${fx.prefix} Arquivado Concorrente X`)).status, 404);
  });
});

describe("barreira no banco de dados (gatilho da migration 20261202000001)", () => {
  test("o PostgreSQL recusa alterar dados cadastrais sem subir a versão", async () => {
    const m = await fx.create({ name: `${fx.prefix} Gatilho` });
    await assert.rejects(
      prisma.$executeRaw`UPDATE "Material" SET "name" = ${`${fx.prefix} Gatilho Burlado`} WHERE "id" = ${m.id}`,
    );
    await assert.rejects(
      prisma.$executeRaw`UPDATE "Material" SET "name" = ${`${fx.prefix} Gatilho Pulo`}, "version" = "version" + 5 WHERE "id" = ${m.id}`,
    );
    const stillThere = await prisma.material.findUnique({ where: { id: m.id } });
    assert.equal(stillThere.name, `${fx.prefix} Gatilho`);
    assert.equal(stillThere.version, 1);
  });

  test("com a versão incrementada em 1 a alteração é aceita; saldo e 'active' não exigem versão", async () => {
    const m = await fx.create({ name: `${fx.prefix} Gatilho Ok` });
    await prisma.$executeRaw`UPDATE "Material" SET "name" = ${`${fx.prefix} Gatilho Ok 2`}, "version" = "version" + 1 WHERE "id" = ${m.id}`;
    await prisma.$executeRaw`UPDATE "Material" SET "currentQuantity" = "currentQuantity" + 1 WHERE "id" = ${m.id}`;
    const saved = await prisma.material.findUnique({ where: { id: m.id } });
    assert.equal(saved.version, 2);
    assert.equal(saved.currentQuantity, 11);
  });

  test("version < 1 é recusada pelo CHECK", async () => {
    const m = await fx.create({ name: `${fx.prefix} Check Versao` });
    await assert.rejects(prisma.$executeRaw`UPDATE "Material" SET "version" = 0 WHERE "id" = ${m.id}`);
  });
});
