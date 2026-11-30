const authService = require("../services/authService");
const { validateLogin } = require("../validators/userValidator");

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

module.exports = { login, logout, me };
