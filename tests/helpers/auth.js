// Usuários e sessões de teste. Os e-mails começam com o prefixo do arquivo de teste (em minúsculas),
// o que permite a limpeza em cleanupByPrefix().
const request = require("supertest");
const prisma = require("../../src/config/prisma");
const { hashPassword } = require("../../src/services/passwordService");
const { createSessionFor } = require("../../src/services/authService");

let counter = 0;

async function createTestUser(prefix, role, name, password = "Senha-de-teste-1") {
  counter += 1;
  const user = await prisma.user.create({
    data: {
      name,
      email: `${prefix.toLowerCase()}${role.toLowerCase()}${counter}-${Date.now()}@teste.local`,
      passwordHash: await hashPassword(password),
      role,
    },
  });
  const token = await createSessionFor(user.id);
  return { user, token, password };
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

// Equivalente a request(app), mas já enviando o token.
function authed(app, token) {
  const call = (method) => (path) => request(app)[method](path).set("Authorization", `Bearer ${token}`);
  return { get: call("get"), post: call("post"), put: call("put"), patch: call("patch"), delete: call("delete") };
}

module.exports = { createTestUser, bearer, authed };
