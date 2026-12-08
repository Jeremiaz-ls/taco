const authService = require("../services/authService");
const { validateLogin, validateChangePassword } = require("../validators/userValidator");

async function login(req, res) {
  const { email, password } = validateLogin(req.body);
  const data = await authService.login(email, password, req.ip);
  res.json({ data });
}

async function logout(req, res) {
  await authService.logout(req.authToken);
  res.status(204).end();
}

async function me(req, res) {
  res.json({ data: authService.toSessionUser(req.user) });
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = validateChangePassword(req.body);
  await authService.changePassword(req.user, currentPassword, newPassword, req.authToken);
  res.status(204).end();
}

module.exports = { login, logout, me, changePassword };
