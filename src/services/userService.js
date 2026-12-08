// Administração de usuários. Regras de proteção: ninguém remove/bloqueia/rebaixa a si mesmo e
// o sistema nunca fica sem um administrador ativo.
const prisma = require("../config/prisma");
const { NotFoundError, ConflictError } = require("../errors/AppError");
const { hashPassword } = require("./passwordService");
const { toUserResponse } = require("./authService");

async function listUsers() {
  const users = await prisma.user.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }] });
  return users.map(toUserResponse);
}

async function createUser({ name, email, password, role }) {
  try {
    // A senha informada pelo administrador é provisória: o usuário precisa trocá-la no primeiro acesso.
    const user = await prisma.user.create({ data: { name, email, role, passwordHash: await hashPassword(password), mustChangePassword: true } });
    return toUserResponse(user);
  } catch (error) {
    if (error?.code === "P2002") throw new ConflictError("Já existe um usuário com este e-mail.");
    throw error;
  }
}

async function assertNotLastAdmin(tx, user) {
  if (user.role !== "ADMIN" || !user.active) return;
  const others = await tx.user.count({ where: { role: "ADMIN", active: true, NOT: { id: user.id } } });
  if (others === 0) throw new ConflictError("O sistema precisa ter ao menos um administrador ativo.");
}

async function updateUser(id, { password, ...data }, actor) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundError("Usuário não encontrado.");
    const losesAdmin = (data.role !== undefined && data.role !== "ADMIN") || data.active === false;
    if (actor?.id === id && losesAdmin) throw new ConflictError("Você não pode bloquear ou rebaixar a si mesmo.");
    if (losesAdmin) await assertNotLastAdmin(tx, user);

    const update = { ...data };
    if (password) {
      update.passwordHash = await hashPassword(password);
      update.mustChangePassword = true; // redefinida por um administrador: provisória
    }
    try {
      const saved = await tx.user.update({ where: { id }, data: update });
      // Bloqueio, troca de perfil ou de senha encerram as sessões abertas do usuário.
      if (data.active === false || data.role !== undefined || password) await tx.session.deleteMany({ where: { userId: id } });
      return toUserResponse(saved);
    } catch (error) {
      if (error?.code === "P2002") throw new ConflictError("Já existe um usuário com este e-mail.");
      throw error;
    }
  });
}

async function deleteUser(id, actor) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundError("Usuário não encontrado.");
    if (actor?.id === id) throw new ConflictError("Você não pode excluir o próprio usuário.");
    await assertNotLastAdmin(tx, user);
    // Registros históricos permanecem (guardam o nome em texto); sessões são apagadas em cascata.
    await tx.user.delete({ where: { id } });
  });
}

module.exports = { listUsers, createUser, updateUser, deleteUser };
