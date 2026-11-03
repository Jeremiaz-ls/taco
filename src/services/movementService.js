// AI-IMPLEMENTED (consulta do histórico) / TEAM-TO-IMPLEMENT (registro de movimentações)
const prisma = require("../config/prisma");
const { NotImplementedFeatureError } = require("../errors/AppError");

function toMovementResponse(movement) {
  return {
    id: movement.id,
    type: movement.type,
    quantity: movement.quantity,
    note: movement.note,
    createdAt: movement.createdAt,
    material: movement.material
      ? { id: movement.material.id, name: movement.material.name, unit: movement.material.unit }
      : undefined,
  };
}

// Lista as movimentações mais recentes (dados reais do banco).
// TEAM-TO-IMPLEMENT (TACO-009, opcional): filtros por material, tipo e período.
async function listMovements({ limit = 50 } = {}) {
  const movements = await prisma.stockMovement.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    include: { material: { select: { id: true, name: true, unit: true } } },
  });
  return movements.map(toMovementResponse);
}

// TEAM-TO-IMPLEMENT
// Tarefa TACO-006: registrar uma entrada ou saída de estoque (POST /api/movements).
// REGRAS OBRIGATÓRIAS (ver seção 6.2 do prompt-mestre e docs/PLANO_DE_DESENVOLVIMENTO.md):
//   - validar materialId, type (ENTRADA | SAIDA) e quantity (inteiro > 0); note é opcional;
//   - rejeitar saída maior que o saldo disponível, sem alterar nada;
//   - atualizar o saldo E gravar a movimentação na MESMA transação (prisma.$transaction);
//   - evitar que duas saídas simultâneas deixem o saldo incorreto (pesquise: atualização
//     condicional/atômica ou bloqueio de linha SELECT ... FOR UPDATE);
//   - nunca editar nem apagar movimentações antigas.
// Enquanto não estiver pronto e testado, a rota responde 501 e a interface mantém o
// formulário desativado. NÃO deixe uma versão insegura "só para funcionar".
async function registerMovement(data) { // eslint-disable-line no-unused-vars
  throw new NotImplementedFeatureError("O registro de entradas e saídas ainda não está disponível.");
}

module.exports = { listMovements, registerMovement, toMovementResponse };
