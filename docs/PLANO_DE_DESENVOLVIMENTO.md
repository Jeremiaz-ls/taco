# Plano de Desenvolvimento — TACO

Estados: `IMPLEMENTADO` · `PARCIAL` · `PENDENTE` · `EM TESTE`.
Marcadores no código: `AI-IMPLEMENTED`, `TEAM-TO-IMPLEMENT`, `TEAM-TO-REVIEW`, `TODO-LEARNING`
(procure por eles com `Ctrl+Shift+F` no VS Code).

> Os estados abaixo refletem o que foi realmente executado. "Testado" significa que os comandos listados em
> `DOCUMENTACAO_IA.md` (seção "Testes executados") foram rodados e o resultado foi registrado.

## 1. Visão geral

| ID | Funcionalidade | Categoria | Estado | Dificuldade | Responsável |
|---|---|---|---|---|---|
| TACO-001 | Preparar ambiente e executar o projeto | — | PENDENTE (você executa) | Fácil | A definir |
| TACO-002 | Compreender a estrutura do frontend | — | PENDENTE (estudo) | Fácil | A definir |
| TACO-003 | Compreender a API e o acesso ao banco | — | PENDENTE (estudo) | Fácil | A definir |
| — | Estrutura, Docker Compose, Prisma, migration, seed | A | IMPLEMENTADO | — | — |
| — | Cadastro de materiais (API + tela + validação) | A | IMPLEMENTADO | — | — |
| — | Listagem, detalhe e busca por nome | A | IMPLEMENTADO | — | — |
| — | Dashboard: indicadores, gráfico por categoria, itens em atenção | A | IMPLEMENTADO | — | — |
| — | Histórico de movimentações (somente leitura) | A | IMPLEMENTADO | — | — |
| — | Testes de criação, validação, consulta, 404 e persistência | A | IMPLEMENTADO | — | — |
| TACO-004 | Edição de materiais | B | PARCIAL | Média | A definir |
| TACO-005 | Filtros por categoria/situação e ordenação | B | PARCIAL | Média | A definir |
| TACO-006 | Registro de entradas e saídas (transação, saldo, concorrência) | C | PENDENTE | Difícil | A definir |
| TACO-007 | Validação específica: material duplicado | C | PENDENTE | Fácil | A definir |
| TACO-008 | Gráfico de entradas e saídas por período | C | PENDENTE | Média | A definir |
| TACO-009 | Filtros do histórico de movimentações | C | PENDENTE | Média | A definir |
| TACO-010 | Testes automatizados adicionais | C | PENDENTE | Média | A definir |
| TACO-011 | Arquivamento de materiais | C | PENDENTE | Média | A definir |
| TACO-012 | Melhorias de acessibilidade | C | PENDENTE | Fácil | A definir |
| TACO-013 | Revisão de regras de negócio e documentação | — | PENDENTE | Fácil | A definir |
| TACO-014 | Funcionalidade extra escolhida pelo grupo | C | PENDENTE | A definir | A definir |

Nenhuma tarefa está em `EM TESTE` neste momento. Ao terminar uma tarefa, mude para `EM TESTE`, rode os testes
manuais e automáticos descritos nela e só então marque `IMPLEMENTADO`.

### Sugestão de divisão em duas frentes (não é atribuição)

- **Frente 1 (dados e regras — backend):** TACO-006, TACO-007, TACO-011, TACO-010 (testes do backend).
- **Frente 2 (interface — frontend):** TACO-004 (tela), TACO-005 (tela), TACO-008 (gráfico), TACO-012.
- **Em dupla:** TACO-001 a 003, TACO-004/005 (backend + frontend combinados), TACO-013, TACO-014.
- Cada integrante deve conseguir explicar **todo** o fluxo (rota → controller → service → Prisma → resposta → tela),
  mesmo nas tarefas que não implementou.

---

## 2. Categoria A — já implementado (estudar e revisar)

Para cada item: arquivos e como conferir manualmente.

- **Ambiente e banco** — `docker-compose.yml`, `.env.example`, `prisma/schema.prisma`,
  `prisma/migrations/20261022000000_init/migration.sql`, `prisma/seed.js`.
  Conferir: `npm run db:up`, `npm run db:deploy`, `npm run db:seed`, `npm run db:studio`.
  Atenção ao final da migration: as restrições `CHECK` (saldo ≥ 0, quantidade da movimentação > 0) foram escritas à mão.
- **Cadastro** — `src/validators/materialValidator.js`, `src/services/materialService.js` (`createMaterial`),
  `src/controllers/materialController.js`, `frontend/src/components/MaterialForm.tsx`, `frontend/src/pages/MaterialCreatePage.tsx`.
  Conferir: cadastrar um material em *Materiais → Novo material*; abrir o Prisma Studio e ver a linha em `Material` e a
  entrada "Saldo inicial no cadastro" em `StockMovement`.
- **Listagem e busca** — `materialService.listMaterials`, `frontend/src/pages/MaterialsPage.tsx`.
- **Dashboard** — `src/services/dashboardService.js`, `frontend/src/pages/DashboardPage.tsx`.
- **Histórico (leitura)** — `src/services/movementService.js` (`listMovements`), `frontend/src/pages/MovementsPage.tsx`.
- **Regra de situação do estoque** — `src/services/stockStatus.js` (OUT = saldo 0; LOW = saldo > 0 e ≤ mínimo; OK = acima do mínimo).

---

## 3. Tarefas

### TACO-001 — Preparar ambiente e executar o projeto
- **Objetivo:** rodar banco, API e frontend na sua máquina.
- **Pré-requisitos:** Node 22–24, Git, Docker Desktop, VS Code.
- **Arquivos:** `README.md`, `.env.example`.
- **Passos:** siga o README (seções 2 e 3). Cadastre um material e confirme no Prisma Studio.
- **Critérios de conclusão:** `npm test` roda; o dashboard mostra os dados do seed; um material cadastrado por você aparece na lista.
- **Como testar:** `http://localhost:3333/api/health` responde `{"status":"ok"}`; `http://localhost:5173` abre o dashboard.
- **Explicar na apresentação:** o papel de cada processo (banco, API, frontend) e por que existe o `.env`.

### TACO-002 — Compreender a estrutura do frontend
- **Objetivo:** saber onde ficam páginas, componentes, chamadas à API e tipos.
- **Pré-requisitos:** TACO-001. Leia `docs/GUIA_DE_LEITURA_DO_CODIGO.md`.
- **Arquivos:** `frontend/src/App.tsx`, `pages/`, `components/`, `services/`, `hooks/useAsync.ts`.
- **Passos:** siga o caminho do clique em "Novo material" até o `POST`; descubra onde o texto de erro de cada campo é gerado.
- **Critérios:** você consegue desenhar o fluxo no papel sem olhar o código.
- **Como testar:** desligue a API e veja a mensagem de erro; ligue de novo e use "Tentar novamente".
- **Explicar:** o que o `useAsync` faz, por que o `services/api.ts` centraliza o `fetch`, como o proxy do Vite evita CORS.

### TACO-003 — Compreender a API e o acesso ao banco
- **Objetivo:** entender rota → controller → service → Prisma.
- **Arquivos:** `src/routes/index.js`, `src/controllers/*`, `src/services/*`, `src/config/prisma.js`, `prisma/schema.prisma`.
- **Passos:** teste cada rota no Thunder Client (lista no README); provoque um 400 e um 404 de propósito.
- **Critérios:** você explica a diferença entre validator, service e controller.
- **Como testar:** compare a resposta da API com as linhas no Prisma Studio.
- **Explicar:** por que o `errorHandler` existe, o que `onDelete: Restrict` impede, por que há `CHECK` no banco além da validação no código.

### TACO-004 — Edição de materiais (PARCIAL)
- **Já pronto:** rota `PUT /api/materials/:id` (responde 501); `updateMaterial()` no frontend (`services/materialService.ts`);
  `MaterialForm` com `mode="edit"` (preenche campos e bloqueia o saldo); botão "Editar" desabilitado na lista.
- **Falta:** validator de atualização; lógica do service; página e rota de edição; habilitar o botão; teste automatizado.
- **Arquivos a alterar:** `src/validators/materialValidator.js`, `src/services/materialService.js` (`updateMaterial`),
  `src/controllers/materialController.js` (`update`), `frontend/src/App.tsx`, nova `frontend/src/pages/MaterialEditPage.tsx`,
  `frontend/src/pages/MaterialsPage.tsx` (botão), `tests/`.
- **O que implementar:** `validateUpdateMaterial` (sem `currentQuantity`), `updateMaterial` (404 se não existir; atualiza só
  nome, categoria, mínimo, unidade, descrição), página de edição com `getMaterialById` + `MaterialForm mode="edit"`.
  **Não** permitir alterar saldo por aqui.
- **Resultado esperado:** editar e ver a alteração na lista e no Prisma Studio; `updatedAt` muda.
- **Pré-requisitos:** TACO-002 e 003.
- **Como testar:** (1) editar nome e mínimo → refletem na lista; (2) enviar `currentQuantity` no corpo → é ignorado ou rejeitado, saldo intacto;
  (3) editar id inexistente → 404; (4) nome vazio → 400 e nada muda.
- **Explicar:** por que saldo só muda por movimentação; como o 404 e o 400 chegam à tela.

### TACO-005 — Filtros e ordenação (PARCIAL)
- **Já pronto:** busca por nome (backend e tela); selects de categoria e situação **desabilitados** na tela; `listCategories()` no frontend.
- **Falta:** filtrar por `categoryId` e por situação (`LOW`, `OUT`, `OK`); ordenar por nome/quantidade/data.
- **Arquivos:** `src/controllers/materialController.js` (`list`), `src/services/materialService.js` (`listMaterials`),
  `frontend/src/services/materialService.ts`, `frontend/src/pages/MaterialsPage.tsx`.
- **O que implementar:** ler os parâmetros e validá-los (valores inválidos → 400); aplicar no `where`/`orderBy`.
  O filtro por situação compara duas colunas — o Prisma não faz isso no `where`: decida entre filtrar em JavaScript com
  `getStockStatus()` ou usar `$queryRaw`, e justifique.
- **Resultado esperado:** combinar busca + categoria + situação na tela.
- **Como testar:** `GET /api/materials?status=LOW` devolve só itens de estoque baixo; `?categoryId=1&search=cabo`; conferir contra o seed
  (itens baixos: Conector RJ45, HD externo 1 TB, Abraçadeira; zerado: Teclado USB).
- **Explicar:** o custo/benefício da solução escolhida e o que mudaria com muitos milhares de itens.

### TACO-006 — Entradas e saídas de estoque (PENDENTE · difícil)
- **Já pronto:** tabelas `StockMovement` e `Material` com `CHECK`; `GET /api/movements`; rota `POST /api/movements` (responde 501);
  botão "Registrar movimentação" desabilitado com explicação; cenários de teste em `tests/pending.test.js` (`todo`).
- **Falta:** toda a regra. **Não ative o botão antes de a regra estar completa e testada.**
- **Arquivos:** `src/services/movementService.js` (`registerMovement`), `src/controllers/movementController.js` (`create`),
  novo `src/validators/movementValidator.js`, `frontend/src/pages/MovementsPage.tsx`, novo serviço no frontend, `tests/`.
- **Regras obrigatórias:** quantidade inteira > 0; tipo `ENTRADA`/`SAIDA`; saída ≤ saldo; **atualizar saldo e gravar movimentação na
  mesma transação**; duas saídas simultâneas não podem gerar saldo errado (estude atualização condicional atômica
  `updateMany` com `currentQuantity >= quantidade`, ou `SELECT ... FOR UPDATE`); falha de validação não altera nada; movimentações nunca são editadas.
- **Resultado esperado:** formulário (material, tipo, quantidade, observação) que atualiza saldo e histórico e mostra "saldo insuficiente" quando for o caso.
- **Como testar:** entrada de 5 → saldo +5 e uma linha no histórico; saída maior que o saldo → 400 e saldo igual; quantidade 0/negativa → 400;
  dois `POST` de saída simultâneos (ex.: `Promise.all` em um teste) com saldo 5 e saída 4 cada → exatamente um sucesso.
- **Explicar:** o que é uma transação, o que é condição de corrida e como sua solução a evita.

### TACO-007 — Validação específica: material duplicado (PENDENTE)
- **Objetivo:** impedir dois materiais **ativos** com o mesmo nome na mesma categoria (comparação sem diferenciar maiúsculas).
- **Arquivos:** `src/services/materialService.js` (`createMaterial`), possivelmente `materialValidator.js`, frontend (`MaterialForm` já exibe erros por campo).
- **Passos:** decidir onde a regra mora (ela consulta o banco → service); responder 409 ou 400 com `field: "name"`.
- **Critérios:** tentar cadastrar duplicado mostra a mensagem no campo Nome e não grava.
- **Como testar:** cadastrar "Cabo HDMI 2 m" de novo na mesma categoria; mesmo nome em outra categoria deve ser aceito.
- **Explicar:** por que só o código não basta contra cadastros simultâneos e o que uma restrição `UNIQUE` parcial no banco resolveria.

### TACO-008 — Gráfico de entradas e saídas (PENDENTE)
- **Pré-requisito:** TACO-006 (sem saídas registradas o gráfico só terá entradas).
- **Arquivos:** novo endpoint em `dashboardService.js`/`dashboardController.js`/`routes`, `frontend/src/services/dashboardService.ts`, `DashboardPage.tsx`.
- **Passos:** agregar `StockMovement` por dia ou semana e por tipo; desenhar com Recharts; tratar vazio/erro/carregando.
- **Critérios:** o gráfico reflete exatamente o histórico; **sem dados fictícios**.
- **Como testar:** registrar movimentações e conferir os totais contra o Prisma Studio.
- **Explicar:** como o agrupamento por período foi feito (SQL ou JavaScript) e como trata fuso horário.

### TACO-009 — Filtros do histórico (PENDENTE)
- **Arquivos:** `movementService.listMovements`, `movementController.list`, `MovementsPage.tsx`.
- **Passos:** filtros por material, tipo e período; validar datas.
- **Como testar:** combinar filtros e comparar com o banco.

### TACO-010 — Testes automatizados adicionais (PENDENTE)
- **Arquivos:** `tests/pending.test.js` (cenários `todo`), novos `tests/*.test.js`.
- **Passos:** a cada tarefa concluída, transformar os `test.todo` correspondentes em testes reais. Mantenha dados de teste prefixados e limpe-os.
- **Critérios:** `npm test` sem `todo` das tarefas concluídas e sem falhas.
- **Explicar:** o que cada teste garante e por que o banco de testes é separado.

### TACO-011 — Arquivamento de materiais (PENDENTE)
- **Objetivo:** "remover" material da listagem sem apagar histórico (campo `active`).
- **Arquivos:** `routes/index.js` (comentário TACO-011), `materialService.js`, `materialController.js`, `MaterialsPage.tsx`.
- **Passos:** rota `PATCH /api/materials/:id/archive`; confirmação antes na tela; **não criar DELETE físico**.
- **Como testar:** arquivar → some da lista e do dashboard; histórico continua no banco; arquivar inexistente → 404.

### TACO-012 — Acessibilidade (PENDENTE)
- **Sugestões:** link "pular para o conteúdo"; anunciar resultados da busca (`aria-live`); alternativa textual para o gráfico; gerenciar foco ao trocar de página;
  conferir contraste e navegação só por teclado.
- **Arquivos:** `AppLayout.tsx`, `DashboardPage.tsx`, `MaterialsPage.tsx`.
- **Como testar:** navegar só com `Tab`/`Enter`; usar a extensão Lighthouse/axe do navegador e registrar antes/depois.

### TACO-013 — Revisão de regras e documentação (PENDENTE)
- Atualizar este plano, o `DOCUMENTACAO_IA.md` (decisões, alterações manuais, problemas) e o README; conferir se os marcadores no código ainda correspondem ao estado real
  (remova `TEAM-TO-IMPLEMENT` do que foi concluído); anexar os prints do Kanban em `docs/kanban-prints/`.

### TACO-014 — Extra escolhida pelo grupo (PENDENTE)
- Ideias: busca sem diferenciar acentos, exportar lista em CSV, paginação, tema escuro, autenticação simples. Registre a decisão neste plano.

---

## 4. Plano de Kanban (GitHub Projects)

Colunas: **Backlog → Em andamento → Em revisão → Em teste → Concluído**. Crie um card por tarefa TACO-0xx (copie "Critérios de conclusão" e "Como testar"
para o cartão) e tire prints reais do quadro em `docs/kanban-prints/` (a pasta está vazia de propósito — não há prints inventados).

## 5. Estratégia de branches e commits

- `main`: sempre executável. `feature/taco-004-edicao`, `feature/taco-006-movimentacoes`, etc.; um *pull request* por tarefa, revisado pelo outro integrante.
- Commits semânticos que descrevam o que **realmente** mudou: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`.
  Exemplos: `feat: adicionar edição de materiais`, `test: cobrir saída maior que o saldo`, `docs: atualizar plano após TACO-005`.
