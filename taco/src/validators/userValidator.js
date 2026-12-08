const { ValidationError } = require("../errors/AppError");
const { readText, isBlank } = require("./requestValidator");
const { ROLES } = require("../auth/permissions");
const { passwordProblem } = require("../services/passwordService");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readPassword(input, errors, required) {
  if (isBlank(input.password)) {
    if (required) errors.push({ field: "password", message: "A senha é obrigatória." });
    return undefined;
  }
  const problem = passwordProblem(input.password);
  if (problem) {
    errors.push({ field: "password", message: problem });
    return undefined;
  }
  return input.password;
}

function readEmail(input, errors, required) {
  const email = readText(input, "email", "O e-mail", errors, { required, max: 160 });
  if (email && !EMAIL_RE.test(email)) {
    errors.push({ field: "email", message: "Informe um e-mail válido." });
    return undefined;
  }
  return email ? email.toLowerCase() : undefined;
}

function validateCreateUser(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];
  const name = readText(input, "name", "O nome", errors, { required: true });
  const email = readEmail(input, errors, true);
  const password = readPassword(input, errors, true);
  if (!ROLES.includes(input.role)) errors.push({ field: "role", message: `O perfil deve ser um de: ${ROLES.join(", ")}.` });
  if (errors.length > 0) throw new ValidationError(errors);
  return { name, email, password, role: input.role };
}

function validateUpdateUser(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];
  const data = {};
  if (input.name !== undefined) data.name = readText(input, "name", "O nome", errors, { required: true });
  if (input.email !== undefined) data.email = readEmail(input, errors, true);
  if (input.password !== undefined) data.password = readPassword(input, errors, true);
  if (input.role !== undefined) {
    if (!ROLES.includes(input.role)) errors.push({ field: "role", message: `O perfil deve ser um de: ${ROLES.join(", ")}.` });
    else data.role = input.role;
  }
  if (input.active !== undefined) {
    if (typeof input.active !== "boolean") errors.push({ field: "active", message: "O campo ativo deve ser verdadeiro ou falso." });
    else data.active = input.active;
  }
  if (errors.length === 0 && Object.keys(data).length === 0) errors.push({ field: "body", message: "Informe ao menos um campo para alterar." });
  if (errors.length > 0) throw new ValidationError(errors);
  return data;
}

function validateLogin(body) {
  const input = body && typeof body === "object" ? body : {};
  if (typeof input.email !== "string" || typeof input.password !== "string" || !input.email.trim() || !input.password) {
    throw new ValidationError([{ field: "email", message: "Informe e-mail e senha." }]);
  }
  return { email: input.email, password: input.password };
}

function validateChangePassword(body) {
  const input = body && typeof body === "object" ? body : {};
  const errors = [];
  if (typeof input.currentPassword !== "string" || !input.currentPassword) errors.push({ field: "currentPassword", message: "Informe a senha atual." });
  const problem = passwordProblem(input.newPassword);
  if (problem) errors.push({ field: "newPassword", message: problem });
  else if (input.newPassword === input.currentPassword) errors.push({ field: "newPassword", message: "A nova senha deve ser diferente da atual." });
  if (errors.length > 0) throw new ValidationError(errors);
  return { currentPassword: input.currentPassword, newPassword: input.newPassword };
}

module.exports = { validateCreateUser, validateUpdateUser, validateLogin, validateChangePassword };
