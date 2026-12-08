// Autenticação e permissões por perfil (ADMIN, ESTOQUISTA, COLABORADOR). Verifica o BACKEND,
// não a interface: as rotas precisam recusar mesmo quando alguém chama a API diretamente.
require("./helpers/testEnv");
const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
const { resetRateLimit } = require("../src/services/authService");
const { cleanupByPrefix } = require("./helpers/cleanup");
const { createTestUser, authed } = require("./helpers/auth");

const PREFIX = "__teste_auth__";
const u = {};
let material;
const as = (who) => authed(app, u[who].token);
const body = (extra = {}) => ({ materialId: material.id, quantity: 1, collaborator: "Zé", requester: "Rita", location: "PCM", ...extra });

before(async () => {
  u.admin = await createTestUser(PREFIX, "ADMIN", "Admin Teste");
  u.estoque = await createTestUser(PREFIX, "ESTOQUISTA", "Estoquista Teste");
  u.colab = await createTestUser(PREFIX, "COLABORADOR", "Colab Um");
  u.colab2 = await createTestUser(PREFIX, "COLABORADOR", "Colab Dois");
  const category = await prisma.category.create({ data: { name: `${PREFIX} Cat` } });
  material = await prisma.material.create({ data: { name: `${PREFIX} Mat`, categoryId: category.id, currentQuantity: 100 } });
});
after(async () => {
  await cleanupByPrefix(prisma, PREFIX);
  await prisma.$disconnect();
});

describe("login e sessão", () => {
  test("login válido devolve token, perfil e permissões; a senha nunca volta na resposta", async () => {
    resetRateLimit();
    const res = await request(app).post("/api/auth/login").send({ email: u.estoque.user.email.toUpperCase(), password: u.estoque.password });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.role, "ESTOQUISTA");
    assert.ok(res.body.data.user.permissions.includes("request:confirm"));
    assert.ok(!JSON.stringify(res.body).includes("passwordHash"));
    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${res.body.data.token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, u.estoque.user.email);
  });

  test("senha guardada como hash scrypt, nunca em texto puro", async () => {
    const row = await prisma.user.findUnique({ where: { id: u.admin.user.id } });
    assert.ok(row.passwordHash.startsWith("scrypt$"));
    assert.ok(!row.passwordHash.includes(u.admin.password));
  });

  test("credenciais inválidas e usuário bloqueado recebem a mesma mensagem 401", async () => {
    resetRateLimit();
    const wrong = await request(app).post("/api/auth/login").send({ email: u.colab.user.email, password: "errada-errada" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "naoexiste@teste.local", password: "qualquer-coisa" });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.message, unknown.body.message);
    assert.equal((await request(app).post("/api/auth/login").send({})).status, 400);
  });

  test("após muitas falhas o login é limitado (429)", async () => {
    resetRateLimit();
    let last;
    for (let i = 0; i < 10; i++) last = await request(app).post("/api/auth/login").send({ email: "alvo@teste.local", password: "x".repeat(10) });
    assert.equal(last.status, 429);
    resetRateLimit();
  });

  test("logout invalida o token", async () => {
    resetRateLimit();
    const login = await request(app).post("/api/auth/login").send({ email: u.colab2.user.email, password: u.colab2.password });
    const token = login.body.data.token;
    assert.equal((await request(app).post("/api/auth/logout").set("Authorization", `Bearer ${token}`)).status, 204);
    assert.equal((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)).status, 401);
  });

  test("sessão expirada é recusada", async () => {
    const temp = await createTestUser(PREFIX, "COLABORADOR", "Sessao Expirada"); // usuário próprio: não afeta os demais testes
    const token = temp.token;
    await prisma.session.updateMany({ where: { userId: temp.user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)).status, 401);
  });

  test("rotas protegidas recusam requisições sem token ou com token falso (401)", async () => {
    for (const path of ["/api/materials", "/api/requests", "/api/purchases", "/api/history", "/api/dashboard/summary", "/api/users"]) {
      assert.equal((await request(app).get(path)).status, 401, path);
      assert.equal((await request(app).get(path).set("Authorization", "Bearer token-falso")).status, 401, path);
    }
    // o cabeçalho antigo X-Actor-Name não identifica ninguém
    assert.equal((await request(app).get("/api/materials").set("X-Actor-Name", "Admin")).status, 401);
  });
});

describe("perfil COLABORADOR", () => {
  test("pode consultar materiais e solicitar; vê só as próprias solicitações", async () => {
    assert.equal((await as("colab").get("/api/materials")).status, 200);
    const mine = await as("colab").post("/api/requests").send(body());
    assert.equal(mine.status, 201);
    const other = await as("colab2").post("/api/requests").send(body());
    assert.equal(other.status, 201);

    const list = await as("colab").get("/api/requests");
    assert.ok(list.body.data.length >= 1);
    assert.ok(list.body.data.every((r) => r.createdById === u.colab.user.id));
    // tentar "forçar" outro escopo pela query não funciona
    const forced = await as("colab").get(`/api/requests?collaborator=`);
    assert.ok(forced.body.data.every((r) => r.createdById === u.colab.user.id));
    assert.equal((await as("colab").get(`/api/requests/${mine.body.data.id}`)).status, 200);
    assert.equal((await as("colab").get(`/api/requests/${other.body.data.id}`)).status, 404);
  });

  test("não altera estoque, não confirma/cancela, não vê histórico, compras, dashboard nem usuários", async () => {
    const created = await as("admin").post("/api/requests").send(body());
    const id = created.body.data.id;
    const denied = [
      as("colab").post("/api/movements").send({ materialId: material.id, type: "ENTRADA", quantity: 1 }),
      as("colab").post("/api/withdrawals").send(body()),
      as("colab").post(`/api/requests/${id}/confirm`).send(),
      as("colab").post(`/api/requests/${id}/cancel`).send(),
      as("colab").post("/api/materials").send({ name: `${PREFIX} X`, categoryId: 1, currentQuantity: 1, minimumQuantity: 0, unit: "UNIDADE" }),
      as("colab").get("/api/history"),
      as("colab").get("/api/movements"),
      as("colab").get("/api/purchases"),
      as("colab").post("/api/purchases").send({}),
      as("colab").get("/api/dashboard/summary"),
      as("colab").get("/api/users"),
      as("colab").post("/api/users").send({}),
    ];
    for (const res of await Promise.all(denied)) assert.equal(res.status, 403);
  });
});

describe("perfil ESTOQUISTA", () => {
  test("registra entrada, retirada imediata, confirma entrega, consulta histórico e compras", async () => {
    assert.equal((await as("estoque").post("/api/movements").send({ materialId: material.id, type: "ENTRADA", quantity: 5 })).status, 201);
    assert.equal((await as("estoque").post("/api/withdrawals").send(body())).status, 201);
    const pending = await as("colab").post("/api/requests").send(body());
    const confirm = await as("estoque").post(`/api/requests/${pending.body.data.id}/confirm`).send();
    assert.equal(confirm.status, 200);
    assert.equal(confirm.body.data.confirmedByName, "Estoquista Teste");
    assert.equal((await as("estoque").get("/api/requests")).status, 200);
    assert.equal((await as("estoque").get("/api/history")).status, 200);
    assert.equal((await as("estoque").get("/api/purchases")).status, 200);
    const purchase = await as("estoque").post("/api/purchases").send({ materialId: material.id, quantity: 3, requestedBy: "Estoquista" });
    assert.equal(purchase.status, 201);
  });

  test("não cadastra materiais, não faz ajuste, não cancela solicitações, não administra usuários", async () => {
    const pending = await as("colab").post("/api/requests").send(body());
    const denied = [
      as("estoque").post("/api/materials").send({}),
      as("estoque").post("/api/movements").send({ materialId: material.id, type: "AJUSTE", direction: "DIMINUIR", quantity: 1, note: "x" }),
      as("estoque").post(`/api/requests/${pending.body.data.id}/cancel`).send(),
      as("estoque").get("/api/users"),
      as("estoque").post("/api/users").send({}),
      as("estoque").patch("/api/users/1").send({ role: "ADMIN" }),
      as("estoque").delete("/api/users/1"),
    ];
    for (const res of await Promise.all(denied)) assert.equal(res.status, 403);
  });
});

describe("perfil ADMINISTRADOR e gestão de usuários", () => {
  test("cria, altera, bloqueia e exclui usuários; bloqueio derruba a sessão", async () => {
    const created = await as("admin").post("/api/users").send({ name: "Novo Colab", email: `${PREFIX.toLowerCase()}novo@teste.local`, password: "SenhaForte123", role: "COLABORADOR" });
    assert.equal(created.status, 201);
    assert.ok(!("passwordHash" in created.body.data));
    const id = created.body.data.id;

    assert.equal((await as("admin").post("/api/users").send({ name: "Dup", email: created.body.data.email, password: "SenhaForte123", role: "COLABORADOR" })).status, 409);
    assert.equal((await as("admin").post("/api/users").send({ name: "Fraco", email: "fraco@teste.local", password: "123", role: "COLABORADOR" })).status, 400);

    resetRateLimit();
    const login = await request(app).post("/api/auth/login").send({ email: created.body.data.email, password: "SenhaForte123" });
    assert.equal(login.status, 200);
    const token = login.body.data.token;

    assert.equal((await as("admin").patch(`/api/users/${id}`).send({ active: false })).status, 200);
    assert.equal((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)).status, 401);
    resetRateLimit();
    assert.equal((await request(app).post("/api/auth/login").send({ email: created.body.data.email, password: "SenhaForte123" })).status, 401);

    assert.equal((await as("admin").delete(`/api/users/${id}`)).status, 204);
    assert.equal((await as("admin").delete(`/api/users/${id}`)).status, 404);
  });

  test("não exclui nem bloqueia a si mesmo; excluir usuário preserva o histórico", async () => {
    assert.equal((await as("admin").delete(`/api/users/${u.admin.user.id}`)).status, 409);
    assert.equal((await as("admin").patch(`/api/users/${u.admin.user.id}`).send({ active: false })).status, 409);
    const req = await as("colab2").post("/api/requests").send(body());
    await as("admin").delete(`/api/users/${u.colab2.user.id}`);
    const kept = await prisma.materialRequest.findUnique({ where: { id: req.body.data.id } });
    assert.equal(kept.createdByName, "Colab Dois");
    assert.equal(kept.createdById, null);
  });

  test("administrador pode ajustar estoque, cancelar solicitações e ver tudo", async () => {
    assert.equal((await as("admin").post("/api/movements").send({ materialId: material.id, type: "AJUSTE", direction: "DIMINUIR", quantity: 1, note: "Contagem" })).status, 201);
    const pending = await as("colab").post("/api/requests").send(body());
    assert.equal((await as("admin").post(`/api/requests/${pending.body.data.id}/cancel`).send({ reason: "teste" })).status, 200);
    assert.equal((await as("admin").get("/api/dashboard/summary")).status, 200);
    assert.equal((await as("admin").get("/api/users")).status, 200);
  });
});

describe("senha provisória (troca obrigatória, controlada pelo backend)", () => {
  const email = `${PREFIX.toLowerCase()}provisoria@teste.local`;
  const temp = "SenhaProvisoria123";

  test("usuário criado por um administrador só consegue trocar a senha ou sair até trocá-la", async () => {
    resetRateLimit();
    assert.equal((await as("admin").post("/api/users").send({ name: "Provisório", email, password: temp, role: "ESTOQUISTA" })).status, 201);
    const login = await request(app).post("/api/auth/login").send({ email, password: temp });
    assert.equal(login.status, 200);
    assert.equal(login.body.data.user.mustChangePassword, true);
    const h = { Authorization: `Bearer ${login.body.data.token}` };

    // todas as rotas de negócio recusam, com código estável para o frontend
    for (const path of ["/api/materials", "/api/requests", "/api/history", "/api/purchases", "/api/dashboard/summary"]) {
      const res = await request(app).get(path).set(h);
      assert.equal(res.status, 403, path);
      assert.equal(res.body.code, "PASSWORD_CHANGE_REQUIRED", path);
    }
    assert.equal((await request(app).post("/api/withdrawals").set(h).send(body())).status, 403);
    assert.equal((await request(app).get("/api/auth/me").set(h)).status, 200);

    // validações da troca
    const change = (payload) => request(app).post("/api/auth/change-password").set(h).send(payload);
    assert.equal((await change({ currentPassword: "errada-errada1", newPassword: "NovaSenhaForte99" })).status, 400);
    assert.equal((await change({ currentPassword: temp, newPassword: "curta1" })).status, 400);
    assert.equal((await change({ currentPassword: temp, newPassword: "somente-letras-aqui" })).status, 400);
    assert.equal((await change({ currentPassword: temp, newPassword: temp })).status, 400);
    assert.equal((await request(app).get("/api/materials").set(h)).status, 403); // nada mudou

    // troca válida libera o sistema; a senha antiga deixa de funcionar
    assert.equal((await change({ currentPassword: temp, newPassword: "NovaSenhaForte99" })).status, 204);
    assert.equal((await request(app).get("/api/materials").set(h)).status, 200);
    resetRateLimit();
    assert.equal((await request(app).post("/api/auth/login").send({ email, password: temp })).status, 401);
    const again = await request(app).post("/api/auth/login").send({ email, password: "NovaSenhaForte99" });
    assert.equal(again.status, 200);
    assert.equal(again.body.data.user.mustChangePassword, false);
  });

  test("troca de senha encerra as outras sessões do usuário", async () => {
    resetRateLimit();
    const first = await request(app).post("/api/auth/login").send({ email, password: "NovaSenhaForte99" });
    const second = await request(app).post("/api/auth/login").send({ email, password: "NovaSenhaForte99" });
    const keep = { Authorization: `Bearer ${second.body.data.token}` };
    const res = await request(app).post("/api/auth/change-password").set(keep).send({ currentPassword: "NovaSenhaForte99", newPassword: "OutraSenhaForte77" });
    assert.equal(res.status, 204);
    assert.equal((await request(app).get("/api/auth/me").set({ Authorization: `Bearer ${first.body.data.token}` })).status, 401);
    assert.equal((await request(app).get("/api/auth/me").set(keep)).status, 200);
  });

  test("redefinir a senha de um usuário pelo administrador volta a exigir a troca", async () => {
    const target = await prisma.user.findUnique({ where: { email } });
    assert.equal((await as("admin").patch(`/api/users/${target.id}`).send({ password: "SenhaRedefinida55" })).status, 200);
    assert.equal((await prisma.user.findUnique({ where: { id: target.id } })).mustChangePassword, true);
  });

  test("senha fraca é recusada ao criar usuário", async () => {
    for (const password of ["123", "apenasletrasaqui", "1234567890123"]) {
      const res = await as("admin").post("/api/users").send({ name: "Fraco", email: `${PREFIX.toLowerCase()}fraco@teste.local`, password, role: "COLABORADOR" });
      assert.equal(res.status, 400, password);
    }
  });
});
