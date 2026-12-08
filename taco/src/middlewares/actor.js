// Identifica QUEM está executando a operação (cadastrou / confirmou / cancelou).
// O nome vem exclusivamente do usuário autenticado (req.user); cabeçalhos enviados pelo
// cliente NÃO são aceitos, para ninguém se passar por outra pessoa.
function resolveActor(req, res, next) {
  req.actor = req.user ? { id: req.user.id, name: req.user.name, role: req.user.role } : { id: null, name: null, role: null };
  next();
}

module.exports = { resolveActor };
