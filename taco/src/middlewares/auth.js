// Autenticação (quem é você) e autorização (o que você pode fazer). Aplicadas no BACKEND:
// esconder botões no frontend é só conveniência, a barreira real é esta.
const { UnauthorizedError, ForbiddenError } = require("../errors/AppError");
const { authenticate } = require("../services/authService");
const { can } = require("../auth/permissions");

const SESSION_ERROR = "Sessão inválida ou expirada. Faça login novamente.";

// Lê "Authorization: Bearer <token>" e preenche req.user quando a sessão é válida.
async function loadUser(req, res, next) {
  const header = req.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  req.authToken = match ? match[1] : null;
  req.user = match ? await authenticate(match[1]) : null;
  next();
}

// Exige sessão válida, MESMO que a senha ainda seja provisória. Usada só por /auth/me,
// /auth/logout e /auth/change-password (o necessário para o usuário sair ou trocar a senha).
function requireSession(req, res, next) {
  if (!req.user) throw new UnauthorizedError(SESSION_ERROR);
  next();
}

// Senha provisória: nada além da troca de senha é permitido. Controle no backend, não na interface.
function assertPasswordCurrent(user) {
  if (user.mustChangePassword) {
    throw new ForbiddenError("Defina uma nova senha antes de continuar.", "PASSWORD_CHANGE_REQUIRED");
  }
}

function requireAuth(req, res, next) {
  if (!req.user) throw new UnauthorizedError(SESSION_ERROR);
  assertPasswordCurrent(req.user);
  next();
}

// Exige autenticação + pelo menos UMA das permissões listadas.
function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) throw new UnauthorizedError(SESSION_ERROR);
    assertPasswordCurrent(req.user);
    if (!permissions.some((p) => can(req.user.role, p))) throw new ForbiddenError();
    next();
  };
}

module.exports = { loadUser, requireAuth, requireSession, requirePermission };
