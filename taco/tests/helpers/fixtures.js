// AI-IMPLEMENTED
// Apoio comum aos testes: cria uma categoria própria, fabrica materiais de teste e limpa tudo no fim.
// Todos os dados criados começam com um prefixo exclusivo de cada arquivo de teste.
require("./testEnv");
const request = require("supertest");
const app = require("../../src/app");
const prisma = require("../../src/config/prisma");
const { createTestUser, authed } = require("./auth");
const { cleanupByPrefix } = require("./cleanup");

function createFixtures(prefix) {
  const state = { category: null, otherCategory: null, token: null };

  return {
    prefix,
    app,
    prisma,
    // Cliente HTTP já autenticado como administrador (as rotas são protegidas; permissões por perfil: tests/auth.test.js).
    request: () => authed(app, state.token),
    // Cliente SEM token, para testar rotas públicas e recusas 401.
    anonymous: () => request(app),
    get category() { return state.category; },
    get otherCategory() { return state.otherCategory; },

    async setup() {
      state.token = (await createTestUser(prefix, "ADMIN", `${prefix} Administrador`)).token;
      state.category = await prisma.category.upsert({ where: { name: `${prefix} Categoria` }, update: {}, create: { name: `${prefix} Categoria` } });
      state.otherCategory = await prisma.category.upsert({ where: { name: `${prefix} Outra` }, update: {}, create: { name: `${prefix} Outra` } });
    },

    async cleanup() {
      await cleanupByPrefix(prisma, prefix);
      await prisma.$disconnect();
    },

    body(overrides = {}) {
      return { name: `${prefix} Material`, categoryId: state.category.id, currentQuantity: 10, minimumQuantity: 4, unit: "UNIDADE", ...overrides };
    },

    // Cria um material pela API e devolve o objeto da resposta.
    async create(overrides = {}) {
      const res = await authed(app, state.token).post("/api/materials").send(this.body(overrides));
      if (res.status !== 201) throw new Error(`Falha ao criar material de teste: ${res.status} ${JSON.stringify(res.body)}`);
      return res.body.data;
    },

    async balanceOf(id) {
      return (await prisma.material.findUnique({ where: { id } })).currentQuantity;
    },
  };
}

module.exports = { createFixtures };
