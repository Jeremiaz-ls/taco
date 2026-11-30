// TEAM-TO-IMPLEMENT
// Cenários de teste das tarefas pendentes. Estão marcados como "todo": o Node os lista
// como pendentes e NÃO como aprovados. Ao implementar cada tarefa, troque test.todo por
// test(...) e escreva o corpo do teste (veja docs/PLANO_DE_DESENVOLVIMENTO.md).
const { describe, test } = require("node:test");

describe("TACO-004 — edição de materiais", () => {
  test.todo("atualiza nome, categoria, mínimo, unidade e descrição de um material existente");
  test.todo("não permite alterar o saldo (currentQuantity) pela edição");
  test.todo("retorna 404 ao editar material inexistente");
  test.todo("retorna 400 com dados inválidos e não altera o registro");
});

describe("TACO-005 — filtros e ordenação", () => {
  test.todo("filtra por categoria");
  test.todo("filtra materiais com estoque baixo e zerados");
  test.todo("ordena por nome, quantidade e data de cadastro");
});

describe("TACO-007 — validação específica", () => {
  test.todo("impede material ativo duplicado (mesmo nome e categoria)");
});

describe("TACO-011 — arquivamento", () => {
  test.todo("arquivar esconde o material da listagem e preserva o histórico");
});
