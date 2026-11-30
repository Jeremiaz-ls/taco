// Autenticação (quem é você) e autorização (o que você pode fazer). Aplicadas no BACKEND:
// esconder botões no frontend é só conveniência, a barreira real é esta.
const { UnauthorizedError, ForbiddenError } = require("../errors/AppError");
const { authenticate } = require("../services/authService");
const { can } = require("../auth/permissions");

// Lê "Authorization: Bearer <token>" e preenche req.user quando a sessão é válida.
async function loadUser(req, res, next) {
  const header = req.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  req.authToken = match ? match[1] : null;
  req.user = match ? await authenticate(match[1]) : null;
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) throw new UnauthorizedError("Sessão inválida ou expirada. Faça login novamente.");
  next();
}

// Exige autenticação + pelo menos UMA das permissões listadas.
function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) throw new UnauthorizedError("Sessão inválida ou expirada. Faça login novamente.");
    if (!permissions.some((p) => can(req.user.role, p))) throw new ForbiddenError();
    next();
  };
}

module.exports = { loadUser, requireAuth, requirePermission };
