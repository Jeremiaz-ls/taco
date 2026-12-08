// Hash de senha com scrypt (módulo "crypto" do Node, sem dependências externas).
// Formato guardado: scrypt$N$r$p$saltBase64$hashBase64 — os parâmetros ficam junto do hash,
// então podem ser reforçados no futuro sem invalidar senhas antigas.
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const scrypt = promisify(crypto.scrypt);

const N = 16384, R = 8, P = 1, KEYLEN = 64;
const MIN_LENGTH = 10;
const MAX_LENGTH = 128;

// Política: 10 a 128 caracteres, com ao menos uma letra e um número.
// Devolve a mensagem do problema ou null quando a senha é aceitável.
function passwordProblem(password) {
  if (typeof password !== "string" || password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
    return `A senha deve ter entre ${MIN_LENGTH} e ${MAX_LENGTH} caracteres.`;
  }
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) return "A senha deve conter ao menos uma letra e um número.";
  return null;
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64"), hash.toString("base64")].join("$");
}

async function verifyPassword(password, stored) {
  const parts = String(stored).split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return crypto.timingSafeEqual(actual, expected);
}

module.exports = { hashPassword, verifyPassword, passwordProblem, MIN_LENGTH, MAX_LENGTH };
