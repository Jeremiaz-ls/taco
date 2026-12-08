const userService = require("../services/userService");
const { validateCreateUser, validateUpdateUser } = require("../validators/userValidator");
const { parseIdParam } = require("../validators/commonValidator");

async function list(req, res) {
  res.json({ data: await userService.listUsers() });
}
async function create(req, res) {
  res.status(201).json({ data: await userService.createUser(validateCreateUser(req.body)) });
}
async function update(req, res) {
  const id = parseIdParam(req.params.id);
  res.json({ data: await userService.updateUser(id, validateUpdateUser(req.body), req.actor) });
}
async function remove(req, res) {
  await userService.deleteUser(parseIdParam(req.params.id), req.actor);
  res.status(204).end();
}

module.exports = { list, create, update, remove };
