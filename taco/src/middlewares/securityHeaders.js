// Cabeçalhos de segurança para uma API JSON (conjunto equivalente ao padrão do Helmet, sem
// dependência nova). A API nunca devolve HTML, então a política de conteúdo é a mais restritiva.
// O frontend (Vite/React) é servido por outro processo/host: os cabeçalhos dele são configurados lá.
function securityHeaders({ production = false } = {}) {
  return function securityHeadersMiddleware(req, res, next) {
    res.setHeader("Content-Security-Policy", "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Resource-Policy", "same-site");
    res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    // Respostas autenticadas não devem ficar em cache de navegador/proxy.
    res.setHeader("Cache-Control", "no-store");
    // HSTS só faz sentido (e só é respeitado) em HTTPS de produção.
    if (production) res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    next();
  };
}

module.exports = { securityHeaders };
