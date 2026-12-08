// AI-IMPLEMENTED
// Mapa completo da API. Tudo fica sob o prefixo /api (definido em app.js).
const { Router } = require("express");
const categoryController = require("../controllers/categoryController");
const materialController = require("../controllers/materialController");
const movementController = require("../controllers/movementController");
const dashboardController = require("../controllers/dashboardController");
const requestController = require("../controllers/requestController");
const purchaseController = require("../controllers/purchaseController");
const historyController = require("../controllers/historyController");
const authController = require("../controllers/authController");
const userController = require("../controllers/userController");
const { requireSession, requirePermission: need } = require("../middlewares/auth");
const { LOCATION_LABELS } = require("../services/locations");

const router = Router();

// ---- Público ----
router.get("/health", (req, res) => res.json({ status: "ok" }));
router.post("/auth/login", authController.login);

// ---- Sessão ----
// Estas três funcionam mesmo com senha provisória; todo o resto exige a troca (ver middlewares/auth.js).
router.post("/auth/logout", requireSession, authController.logout);
router.get("/auth/me", requireSession, authController.me);
router.post("/auth/change-password", requireSession, authController.changePassword);

// ---- Usuários (somente administrador) ----
router.get("/users", need("user:manage"), userController.list);
router.post("/users", need("user:manage"), userController.create);
router.patch("/users/:id", need("user:manage"), userController.update);
router.delete("/users/:id", need("user:manage"), userController.remove);

// ---- Materiais e categorias ----
router.get("/categories", need("materials:read"), categoryController.list);
router.get("/materials", need("materials:read"), materialController.list);
router.get("/materials/:id", need("materials:read"), materialController.getById);
router.post("/materials", need("materials:write"), materialController.create);

router.put("/materials/:id", need("materials:write"), materialController.update);
// Arquivamento no lugar de exclusão: materiais com histórico nunca são apagados.
router.patch("/materials/:id/archive", need("materials:write"), materialController.archive);

// ---- Estoque: livro-razão, entradas e ajustes ----
router.get("/movements", need("history:read"), movementController.list);
// ENTRADA exige "stock:entry", SAIDA "stock:exit" e AJUSTE "stock:adjust" (conferido no controller por tipo).
router.post("/movements", need("stock:entry", "stock:exit", "stock:adjust"), movementController.create);

// Locais de utilização padronizados (alimenta o select do frontend).
router.get("/locations", need("materials:read"), (req, res) =>
  res.json({ data: Object.entries(LOCATION_LABELS).map(([value, label]) => ({ value, label })) }),
);

// ---- Solicitações antecipadas e retiradas imediatas ----
router.get("/requests", need("request:read:all", "request:read:own"), requestController.list);
router.get("/requests/:id", need("request:read:all", "request:read:own"), requestController.getById);
router.post("/requests", need("request:create"), requestController.createAdvance);
router.post("/requests/:id/confirm", need("request:confirm"), requestController.confirm);
router.post("/requests/:id/cancel", need("request:cancel"), requestController.cancel);
router.post("/withdrawals", need("withdrawal:create"), requestController.createImmediate);

// ---- Compras (RECEBIDA só via /receive, que dá a entrada no estoque) ----
router.get("/purchases", need("purchase:read"), purchaseController.list);
router.get("/purchases/:id", need("purchase:read"), purchaseController.getById);
router.post("/purchases", need("purchase:write"), purchaseController.create);
router.patch("/purchases/:id/status", need("purchase:write"), purchaseController.changeStatus);
router.post("/purchases/:id/receive", need("purchase:write"), purchaseController.receive);

// ---- Histórico geral (somente leitura: não há rotas de edição ou exclusão) ----
router.get("/history", need("history:read"), historyController.list);

router.get("/dashboard/summary", need("dashboard:read"), dashboardController.summary);
router.get("/dashboard/movements-by-period", need("dashboard:read"), dashboardController.movementsByPeriod);

module.exports = router;
