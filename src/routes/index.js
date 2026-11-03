// AI-IMPLEMENTED
// Mapa completo da API. Tudo fica sob o prefixo /api (definido em app.js).
const { Router } = require("express");
const categoryController = require("../controllers/categoryController");
const materialController = require("../controllers/materialController");
const movementController = require("../controllers/movementController");
const dashboardController = require("../controllers/dashboardController");

const router = Router();

router.get("/health", (req, res) => res.json({ status: "ok" }));

router.get("/categories", categoryController.list);

router.get("/materials", materialController.list);
router.get("/materials/:id", materialController.getById);
router.post("/materials", materialController.create);

// TEAM-TO-IMPLEMENT
// Tarefa TACO-004: a rota existe, mas a edição responde 501 até ser implementada.
router.put("/materials/:id", materialController.update);

// TEAM-TO-IMPLEMENT
// Tarefa TACO-011: criar a rota de arquivamento (ex.: PATCH /materials/:id/archive).
// Não crie DELETE físico: materiais com histórico devem ser arquivados, nunca apagados.

router.get("/movements", movementController.list);

// TEAM-TO-IMPLEMENT
// Tarefa TACO-006: a rota existe, mas o registro responde 501 até as regras de saldo
// estarem implementadas e testadas.
router.post("/movements", movementController.create);

router.get("/dashboard/summary", dashboardController.summary);

module.exports = router;
