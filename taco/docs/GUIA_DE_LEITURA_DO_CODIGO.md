# Guia de leitura do código

Como o sistema funciona, de ponta a ponta, para quem está começando:

```
Navegador (React)  ──fetch /api/...──▶  Vite (proxy)  ──▶  Express (porta 3333)  ──▶  Prisma  ──▶  PostgreSQL (Docker)
 pages/ + components/   services/api.ts                      routes → controllers → services          schema.prisma + migrations
```

## 1. Onde encontrar cada coisa

| Quero achar... | Onde está |
|---|---|
| Páginas (telas) | `frontend/src/pages/` — `DashboardPage`, `MaterialsPage`, `MaterialCreatePage`, `MovementsPage` |
| Tabela de rotas do frontend | `frontend/src/App.tsx` |
| Menu lateral e cabeçalho | `frontend/src/layouts/AppLayout.tsx` |
| Componentes reutilizáveis | `frontend/src/components/` (`MaterialForm`, `StockStatusBadge`, `StateViews`…) |
| Componentes base (shadcn/ui) | `frontend/src/components/ui/` (`button`, `card`, `badge`, `input`) |
| Chamadas à API | `frontend/src/services/` — todas passam por `api.ts` |
| Carregamento/erro/recarregar | `frontend/src/hooks/useAsync.ts` |
| Tipos TypeScript | `frontend/src/types/index.ts` |
| Formatação (datas, unidades) | `frontend/src/utils/format.ts` |
| Rotas do Express | `src/routes/index.js` |
| Controllers (HTTP) | `src/controllers/` |
| Serviços (regras + Prisma) | `src/services/` |
| Validações | `src/validators/` (e a validação do navegador em `MaterialForm.tsx`) |
| Erros e respostas de erro | `src/errors/AppError.js`, `src/middlewares/errorHandler.js` |
| Modelos do banco | `prisma/schema.prisma` |
| Migrations | `prisma/migrations/` (a inicial tem `CHECK` escritos à mão no final) |
| Dados de demonstração | `prisma/seed.dev.js` |
| Regras de negócio | `src/services/` — em especial `stockStatus.js`, `materialService.js`, `movementService.js` |
| Testes automatizados | `tests/` — `materials`, `materials-manage` (edição, filtros, duplicidade, arquivo), `movements` (saldo, transação, concorrência) e `dashboard`; apoio em `tests/helpers/` |
| Trechos críticos para entender | procure `TEAM-TO-REVIEW` e leia a seção 4 de `docs/PLANO_DE_DESENVOLVIMENTO.md` |

## 2. Seguindo um caso real: cadastrar um material

1. `MaterialCreatePage.tsx` carrega as categorias (`GET /api/categories`) e mostra o `MaterialForm`.
2. Ao enviar, `MaterialForm.tsx` valida no navegador; se estiver ok chama `createMaterial()` em `services/materialService.ts`.
3. `services/api.ts` faz `POST /api/materials`. Em desenvolvimento o Vite encaminha para `http://localhost:3333`.
4. `src/routes/index.js` direciona para `materialController.create`.
5. O controller chama `validateCreateMaterial()` (`src/validators/materialValidator.js`): tira espaços, converte números e lança `ValidationError` (400) se algo estiver errado.
6. `materialService.createMaterial()` confere se a categoria existe e grava com o Prisma. Se há saldo inicial, cria junto uma `ENTRADA` no histórico (escrita aninhada = uma única transação).
7. O PostgreSQL ainda aplica as restrições do banco (`CHECK`, chaves estrangeiras).
8. A resposta `201` volta; a página navega para `/materiais` e mostra o aviso de sucesso. Erros de campo vindos da API aparecem embaixo de cada campo.

## 3. Seguindo um caso crítico: registrar uma saída

1. `MovementForm.tsx` valida no navegador (inclusive "saldo insuficiente") e chama `createMovement()` (`services/movementService.ts`).
2. `POST /api/movements` → `movementController.create` → `validateCreateMovement()` (`src/validators/movementValidator.js`).
3. `movementService.registerMovement()` abre uma **transação** e executa um `updateMany` que só altera a linha se `currentQuantity >= quantidade`.
   O PostgreSQL trava a linha durante a atualização: duas saídas simultâneas são feitas uma depois da outra, e a segunda reavalia o saldo já atualizado.
4. Se nenhuma linha foi alterada, descobre o motivo (inexistente → 404, arquivado → 409, saldo insuficiente → 400) e a transação termina sem gravar nada.
5. Se deu certo, grava a `StockMovement` na mesma transação e devolve a movimentação e o material com o saldo novo.
6. A tela mostra "Saída de 2 unidades registrada... Novo saldo: N" e recarrega o histórico.

Os testes `tests/movements.test.js` provam: saída maior que o saldo não altera nada; 10 saídas simultâneas com saldo 5 → só 5 passam;
uma falha no banco depois de atualizar o saldo desfaz o saldo (rollback).

## 4. Convenções de marcação

- `AI-IMPLEMENTED`: escrito pela IA; funciona e deve ser **estudado e revisado**.
- `TEAM-TO-REVIEW`: trecho crítico que o grupo precisa entender e validar antes de alterar.
- `TODO-LEARNING`: melhoria opcional para estudo.

Esses marcadores **não aparecem na interface**.

## 5. Como alterar sem quebrar

1. Rode `npm test` antes de começar (deve estar verde) e depois de cada mudança.
2. Mude uma camada por vez: validator → service → controller → rota → serviço do frontend → tela.
3. Teste a API sozinha (Thunder Client) antes de ligar a tela.
4. Mudou o `schema.prisma`? Use `npm run db:migrate -- --name descricao` (cria migration) e **não edite migrations já aplicadas**.
5. Nunca altere saldo fora do fluxo de movimentações e nunca apague materiais com histórico (arquive).
6. Ao terminar uma alteração: atualize o plano, escreva testes e mantenha os comentários do código verdadeiros.
