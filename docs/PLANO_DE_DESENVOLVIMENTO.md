# Plano de Desenvolvimento — TACO

Estados: `IMPLEMENTADO` · `PARCIAL` · `PENDENTE` · `EM TESTE`.
Marcadores no código: `AI-IMPLEMENTED` (escrito pela IA, funcional, para estudar), `TEAM-TO-REVIEW` (trecho crítico que o grupo precisa entender e validar),
`TODO-LEARNING` (melhoria opcional). Não há mais `TEAM-TO-IMPLEMENT`: **todas as funcionalidades previstas foram implementadas**.

> "IMPLEMENTADO" aqui significa: código pronto **e** coberto por testes automatizados que passaram (resultados em `DOCUMENTACAO_IA.md`).
> Isso não substitui a conferência manual do grupo — use a coluna "Como conferir" e registre o resultado.

## 1. Visão geral

| ID | Funcionalidade | Estado | Dificuldade | Responsável |
|---|---|---|---|---|
| — | Estrutura, Docker Compose, Prisma, migrations, seed | IMPLEMENTADO | — | A definir |
| — | Cadastro, listagem, detalhe e busca de materiais | IMPLEMENTADO | — | A definir |
| TACO-004 | Edição de materiais (saldo protegido) | IMPLEMENTADO | Média | A definir |
| TACO-005 | Filtros por categoria/situação e ordenação | IMPLEMENTADO | Média | A definir |
| TACO-006 | Entradas e saídas (transação, saldo, concorrência) | IMPLEMENTADO | Difícil | A definir |
| TACO-007 | Validação de material duplicado | IMPLEMENTADO | Fácil | A definir |
| TACO-008 | Gráfico de entradas e saídas por período | IMPLEMENTADO | Média | A definir |
| TACO-009 | Filtros do histórico de movimentações | IMPLEMENTADO | Média | A definir |
| TACO-010 | Testes automatizados (74) | IMPLEMENTADO | Média | A definir |
| TACO-011 | Arquivamento de materiais | IMPLEMENTADO | Média | A definir |
| TACO-012 | Acessibilidade (pular conteúdo, foco, tabelas dos gráficos, avisos) | IMPLEMENTADO | Fácil | A definir |
| — | Dashboard (indicadores, categorias, atenção, recentes) | IMPLEMENTADO | — | A definir |
| TACO-001 | Preparar o ambiente e executar o projeto | PENDENTE (é o grupo quem executa) | Fácil | A definir |
| TACO-002 | Estudar a estrutura do frontend | PENDENTE (estudo) | Fácil | A definir |
| TACO-003 | Estudar a API e o acesso ao banco | PENDENTE (estudo) | Fácil | A definir |
| TACO-013 | Revisar regras e preencher `DOCUMENTACAO_IA.md`, Kanban e prints | PENDENTE | Fácil | A definir |
| TACO-014 | Funcionalidade extra escolhida pelo grupo (opcional) | PENDENTE | A definir | A definir |

Ao conferir uma tarefa manualmente, anote aqui a data e o resultado (ou mude para `EM TESTE` enquanto estiver conferindo).

### Sugestão de divisão em duas frentes (não é atribuição)

- **Frente 1 (dados e regras):** estudar `src/services/movementService.js`, `materialService.js`, validators, migrations e `tests/`.
- **Frente 2 (interface):** estudar `frontend/src/pages/`, `components/MaterialForm.tsx`, `MovementForm.tsx`, o dashboard e a acessibilidade.
- Cada integrante deve conseguir explicar **todo** o fluxo (tela → API → service → Prisma → banco), mesmo na parte que estudou menos.

---

## 2. Como conferir cada funcionalidade manualmente

| Funcionalidade | Passos | Resultado esperado | Arquivos |
|---|---|---|---|
| Cadastro | *Materiais → Novo material*, preencher e salvar | Aviso de sucesso; item na lista; no Prisma Studio, linha em `Material` e entrada "Saldo inicial no cadastro" em `StockMovement` | `materialValidator.js`, `materialService.js`, `MaterialForm.tsx` |
| Validação | Enviar nome vazio, quantidade negativa | Erros embaixo de cada campo; nada gravado | `materialValidator.js`, `MaterialForm.tsx` |
| Duplicado (007) | Cadastrar o mesmo nome na mesma categoria (mudando maiúsculas) | Erro no campo Nome; em outra categoria é aceito | `materialService.js`, migration 2 |
| Edição (004) | Botão *Editar* na lista; trocar nome/mínimo | Alteração refletida; campo de saldo bloqueado | `materialService.updateMaterial`, `MaterialEditPage.tsx` |
| Filtros (005) | Categoria + situação + busca + ordenação | Lista muda; "Limpar" restaura. No seed: baixos = Conector RJ45, HD externo 1 TB, Abraçadeira; zerado = Teclado USB | `materialService.listMaterials`, `MaterialsPage.tsx` |
| Entrada/saída (006) | *Movimentações → Registrar*: entrada de 5; saída de 2; saída maior que o saldo | Saldo e histórico atualizados; saída maior é recusada com mensagem de saldo insuficiente | `movementService.registerMovement`, `MovementForm.tsx` |
| Histórico (009) | Filtrar por material, tipo e datas | Lista confere com o banco | `movementService.listMovements`, `MovementsPage.tsx` |
| Gráfico (008) | Dashboard → trocar 7/30/90 dias; abrir "Ver os dados do gráfico em tabela" | Totais coincidem com o histórico | `dashboardService.getMovementsByPeriod`, `DashboardPage.tsx` |
| Arquivar (011) | *Arquivar* → confirmar | Some da lista e do dashboard; histórico continua no banco; não aceita movimentação | `materialService.archiveMaterial`, `ConfirmDialog.tsx` |
| Acessibilidade (012) | Navegar só com Tab; primeiro Tab = "Pular para o conteúdo"; trocar de página | Foco vai para o conteúdo; título da aba muda | `AppLayout.tsx` |

---

## 3. Tarefas de estudo e fechamento

### TACO-001 — Preparar o ambiente e executar o projeto
- **Passos:** rode `node scripts/start.js` (README, seção 2); cadastre um material; confira no Prisma Studio (`npm run db:studio`).
- **Concluído quando:** `npm test` passa; o dashboard mostra o seed; seu cadastro aparece na lista.
- **Explicar na apresentação:** o papel do banco, da API e do frontend; por que existe o `.env`.

### TACO-002 — Estudar a estrutura do frontend
- **Leitura:** `docs/GUIA_DE_LEITURA_DO_CODIGO.md`; `App.tsx`, `pages/`, `components/`, `services/`, `hooks/useAsync.ts`.
- **Concluído quando:** você desenha no papel o caminho do clique em "Registrar movimentação" até a API.
- **Explicar:** o que o `useAsync` faz; por que o `services/api.ts` centraliza o `fetch`; como o proxy do Vite evita CORS; como os erros por campo chegam ao formulário.

### TACO-003 — Estudar a API e o acesso ao banco
- **Leitura:** `src/routes/index.js` → `controllers/` → `services/` → `prisma/schema.prisma`.
- **Concluído quando:** você testa cada rota no Thunder Client (tabela do README), provoca 400, 404, 409 e consegue explicar cada resposta.
- **Explicar:** diferença entre validator, service e controller; `onDelete: Restrict`; por que há `CHECK` e índice único no banco além da validação no código.

### TACO-013 — Revisão e documentação
- Preencher os campos **[PREENCHER]** de `DOCUMENTACAO_IA.md` (prompts reais, decisões, alterações manuais, resultados dos seus testes).
- Criar o quadro no GitHub Projects e salvar prints reais em `docs/kanban-prints/` (a pasta está vazia: não há prints inventados).
- Conferir se os comentários do código ainda descrevem o que o código faz depois de qualquer alteração sua.

### TACO-014 — Extra opcional (escolha do grupo)
Ideias: busca sem diferenciar acentos (o `ILIKE` do PostgreSQL depende do *locale*), paginação, exportar CSV, restaurar material arquivado, tema escuro, autenticação simples, testes automatizados do frontend.

---

## 4. Itens que merecem sua atenção ao estudar (TEAM-TO-REVIEW)

1. `movementService.registerMovement` — transação + atualização condicional (por que não "ler, conferir, gravar").
2. `materialService.listMaterials` — por que o filtro por situação roda em JavaScript e o que mudaria com muitos itens.
3. Migrations — as restrições `CHECK` e o índice único parcial foram escritos à mão (o Prisma não os expressa no schema).

## 5. Kanban e Git

Colunas: **Backlog → Em andamento → Em revisão → Em teste → Concluído**. Um cartão por tarefa que o grupo for realizar (estudo, alterações, extras).
Branches: `main` estável + `feature/descricao-curta`; um *pull request* por mudança, revisado pelo outro integrante.
Commits semânticos que descrevam o que **realmente** mudou: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`.
