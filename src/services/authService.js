// Login, sessões e consulta do usuário autenticado.
const crypto = require("node:crypto");
const prisma = require("../config/prisma");
const { UnauthorizedError, TooManyRequestsError, ValidationError } = require("../errors/AppError");
const { hashPassword, verifyPassword } = require("./passwordService");
const { permissionsOf } = require("../auth/permissions");

const SESSION_TTL_MS = (Number(process.env.SESSION_TTL_HOURS) || 8) * 3_600_000;
const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");
const normalizeEmail = (e) => String(e ?? "").trim().toLowerCase();

// Hash "isca": gasta o mesmo tempo quando o e-mail não existe (evita descobrir e-mails pelo tempo de resposta).
let dummyHash;
const getDummyHash = async () => (dummyHash ??= await hashPassword("senha-isca-nao-usada"));

// Limite de tentativas de login por e-mail+IP (em memória: suficiente para uma instância única).
const FAILS = new Map();
const MAX_FAILS = 8;
const WINDOW_MS = 15 * 60_000;
function checkRate(key) {
  const entry = FAILS.get(key);
  if (entry && entry.resetAt > Date.now() && entry.count >= MAX_FAILS) throw new TooManyRequestsError();
}
function registerFail(key) {
  const entry = FAILS.get(key);
  if (!entry || entry.resetAt <= Date.now()) FAILS.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  else entry.count += 1;
}
const resetRateLimit = () => FAILS.clear(); // usado nos testes

function toUserResponse(u) {
  return {
    id: u.id, name: u.name, email: u.email, role: u.role, active: u.active,
    mustChangePassword: u.mustChangePassword, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt,
  };
}
const toSessionUser = (u) => ({ ...toUserResponse(u), permissions: permissionsOf(u.role) });

async function login(email, password, ip = "") {
  const normalized = normalizeEmail(email);
  const key = `${ip}|${normalized}`;
  checkRate(key);

  const user = normalized ? await prisma.user.findUnique({ where: { email: normalized } }) : null;
  const ok = await verifyPassword(String(password ?? ""), user?.passwordHash ?? (await getDummyHash()));
  // Mensagem única para e-mail inexistente, senha errada ou usuário bloqueado.
  if (!user || !ok || !user.active) {
    registerFail(key);
    throw new UnauthorizedError("E-mail ou senha inválidos.");
  }
  FAILS.delete(key);

  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.$transaction([
    prisma.session.create({ data: { tokenHash: sha256(token), userId: user.id, expiresAt } }),
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }), // limpeza de sessões vencidas
  ]);
  return { token, expiresAt, user: toSessionUser(user) };
}

async function logout(token) {
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

// Devolve o usuário da sessão ou null (token ausente/expirado/usuário bloqueado).
async function authenticate(token) {
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt <= new Date() || !session.user.active) return null;
  return session.user;
}

// Troca a senha do próprio usuário (exige a senha atual), encerra as OUTRAS sessões dele e
// remove a obrigação de troca. A sessão usada na troca continua válida.
async function changePassword(user, currentPassword, newPassword, currentToken) {
  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw new ValidationError([{ field: "currentPassword", message: "A senha atual está incorreta." }]);
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() } }),
    prisma.session.deleteMany({ where: { userId: user.id, NOT: { tokenHash: sha256(currentToken) } } }),
  ]);
}

// Cria a sessão diretamente (usado por testes e scripts, sem passar pela senha).
async function createSessionFor(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await prisma.session.create({ data: { tokenHash: sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) } });
  return token;
}

module.exports = { login, logout, changePassword, authenticate, createSessionFor, toUserResponse, toSessionUser, normalizeEmail, resetRateLimit };
