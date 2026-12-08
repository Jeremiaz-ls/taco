// Matriz de permissões: ÚNICA fonte de verdade para o backend e para o frontend (via /auth/me).
// Para mudar o que um perfil pode fazer, altere apenas esta tabela.
const ROLES = ["ADMIN", "ESTOQUISTA", "COLABORADOR"];

const PERMISSIONS = {
  "dashboard:read": ["ADMIN", "ESTOQUISTA"],
  "materials:read": ["ADMIN", "ESTOQUISTA", "COLABORADOR"],
  "materials:write": ["ADMIN"], // cadastrar/editar/arquivar materiais e categorias
  "stock:entry": ["ADMIN", "ESTOQUISTA"], // registrar entradas
  "stock:exit": ["ADMIN", "ESTOQUISTA"], // saída simples de estoque (POST /movements)
  "stock:adjust": ["ADMIN"], // ajustes de estoque
  "withdrawal:create": ["ADMIN", "ESTOQUISTA"], // retirada imediata
  "request:create": ["ADMIN", "COLABORADOR"], // solicitação antecipada
  "request:read:all": ["ADMIN", "ESTOQUISTA"],
  "request:read:own": ["COLABORADOR"],
  "request:confirm": ["ADMIN", "ESTOQUISTA"],
  "request:cancel": ["ADMIN"],
  "purchase:read": ["ADMIN", "ESTOQUISTA"],
  "purchase:write": ["ADMIN", "ESTOQUISTA"],
  "history:read": ["ADMIN", "ESTOQUISTA"],
  "user:manage": ["ADMIN"],
};

const can = (role, permission) => !!PERMISSIONS[permission]?.includes(role);
const permissionsOf = (role) => Object.keys(PERMISSIONS).filter((p) => can(role, p));

module.exports = { ROLES, PERMISSIONS, can, permissionsOf };
