// Logger estruturado, sem dependências: uma linha de JSON por evento, escrita em stdout.
//   {"time":"2026-12-07T19:50:11.317Z","level":"info","msg":"http_request","requestId":"…","method":"GET",…}
// - Níveis: debug < info < warn < error (e "silent" desliga tudo). Configure com LOG_LEVEL.
// - Campos sensíveis (senha, token, authorization, cookie, hash, segredo, chave de API) são
//   SUBSTITUÍDOS por "[REDACTED]" antes de escrever, em qualquer profundidade.
// - Erros viram { name, message, code, stack? }; o stack só vai para o LOG (nunca para o cliente).
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const SENSITIVE_KEY = /pass(word|wd)?|senha|token|secret|segredo|authorization|cookie|credential|api[-_]?key|hash/i;
const MAX_DEPTH = 4;
const MAX_STRING = 1000;

function serializeError(error, { stack = true } = {}) {
  if (!(error instanceof Error)) return { message: String(error).slice(0, MAX_STRING) };
  const out = { name: error.name, message: String(error.message).slice(0, MAX_STRING) };
  if (error.code !== undefined) out.code = error.code;
  if (stack && error.stack) out.stack = error.stack;
  return out;
}

// Copia o valor removendo o que não deve ser registrado.
function sanitize(value, depth = 0, seen = new WeakSet()) {
  if (value instanceof Error) return serializeError(value);
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  if (value === null || typeof value !== "object") return typeof value === "function" ? undefined : value;
  if (value instanceof Date) return value.toISOString();
  if (seen.has(value)) return "[Circular]";
  if (depth >= MAX_DEPTH) return "[Truncated]";
  seen.add(value);
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitize(item, depth + 1, seen));
  const out = {};
  for (const [key, inner] of Object.entries(value)) {
    out[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : sanitize(inner, depth + 1, seen);
  }
  return out;
}

function defaultLevel(env = process.env) {
  const configured = (env.LOG_LEVEL || "").toLowerCase();
  if (configured in LEVELS) return configured;
  return env.NODE_ENV === "test" ? "silent" : "info"; // testes ficam quietos, a menos que se peça
}

function createLogger({ level = defaultLevel(), stream = process.stdout, base = {}, now = () => new Date() } = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;

  function write(levelName, msg, fields) {
    if (LEVELS[levelName] < threshold) return;
    const line = { time: now().toISOString(), level: levelName, msg, ...sanitize({ ...base, ...fields }) };
    stream.write(`${JSON.stringify(line)}\n`);
  }

  return {
    level,
    debug: (msg, fields) => write("debug", msg, fields),
    info: (msg, fields) => write("info", msg, fields),
    warn: (msg, fields) => write("warn", msg, fields),
    error: (msg, fields) => write("error", msg, fields),
    // Logger que repete sempre os mesmos campos (ex.: requestId).
    child: (extra) => createLogger({ level, stream, base: { ...base, ...extra }, now }),
  };
}

module.exports = { createLogger, serializeError, sanitize, defaultLevel, LEVELS };
