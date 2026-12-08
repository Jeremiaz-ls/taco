// Limitador de taxa em memória (janela fixa). Suficiente para uma instância única da API; com
// várias instâncias atrás de um balanceador, use um armazenamento compartilhado (ex.: Redis).
// Ao estourar o limite responde HTTP 429 (via TooManyRequestsError → errorHandler) com Retry-After.
const { TooManyRequestsError } = require("../errors/AppError");

function createRateLimiter({
  windowMs = 15 * 60_000,
  max = 20,
  keyGenerator = (req) => req.ip || "unknown",
  message = "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  now = () => Date.now(),
} = {}) {
  const hits = new Map(); // chave -> { count, resetAt }

  function sweep(time) {
    for (const [key, entry] of hits) if (entry.resetAt <= time) hits.delete(key);
  }

  function middleware(req, res, next) {
    const time = now();
    if (hits.size > 10_000) sweep(time); // evita crescimento sem limite
    const key = keyGenerator(req);
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= time) {
      entry = { count: 0, resetAt: time + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - time) / 1000));
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(resetSeconds));
      throw new TooManyRequestsError(message);
    }
    next();
  }

  middleware.reset = () => hits.clear(); // usado nos testes
  return middleware;
}

module.exports = { createRateLimiter };
