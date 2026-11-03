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

describe("TACO-006 — entradas e saídas", () => {
  test.todo("entrada aumenta o saldo e grava a movimentação");
  test.todo("saída diminui o saldo e grava a movimentação");
  test.todo("saída maior que o saldo retorna 400 e não altera nada");
  test.todo("quantidade zero ou negativa é rejeitada");
  test.todo("duas saídas simultâneas nunca deixam o saldo negativo");
  test.todo("falha ao gravar a movimentação desfaz a atualização do saldo (transação)");
});

describe("TACO-007 — validação específica", () => {
  test.todo("impede material ativo duplicado (mesmo nome e categoria)");
});

describe("TACO-011 — arquivamento", () => {
  test.todo("arquivar esconde o material da listagem e preserva o histórico");
});
