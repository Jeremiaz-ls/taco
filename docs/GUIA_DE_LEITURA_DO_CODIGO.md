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
| Dados de demonstração | `prisma/seed.js` |
| Regras de negócio | `src/services/` — em especial `stockStatus.js`, `materialService.js`, `movementService.js` |
| Testes automatizados | `tests/` (`materials.test.js` real; `pending.test.js` só cenários `todo`) |
| Pontos para completar à mão | procure `TEAM-TO-IMPLEMENT` e consulte `docs/PLANO_DE_DESENVOLVIMENTO.md` |

## 2. Seguindo um caso real: cadastrar um material

1. `MaterialCreatePage.tsx` carrega as categorias (`GET /api/categories`) e mostra o `MaterialForm`.
2. Ao enviar, `MaterialForm.tsx` valida no navegador; se estiver ok chama `createMaterial()` em `services/materialService.ts`.
3. `services/api.ts` faz `POST /api/materials`. Em desenvolvimento o Vite encaminha para `http://localhost:3333`.
4. `src/routes/index.js` direciona para `materialController.create`.
5. O controller chama `validateCreateMaterial()` (`src/validators/materialValidator.js`): tira espaços, converte números e lança `ValidationError` (400) se algo estiver errado.
6. `materialService.createMaterial()` confere se a categoria existe e grava com o Prisma. Se há saldo inicial, cria junto uma `ENTRADA` no histórico (escrita aninhada = uma única transação).
7. O PostgreSQL ainda aplica as restrições do banco (`CHECK`, chaves estrangeiras).
8. A resposta `201` volta; a página navega para `/materiais` e mostra o aviso de sucesso. Erros de campo vindos da API aparecem embaixo de cada campo.

## 3. Convenções de marcação

- `AI-IMPLEMENTED`: escrito pela IA; funciona e deve ser **estudado e revisado**.
- `TEAM-TO-IMPLEMENT`: pendente de verdade — o código ao redor está incompleto de propósito.
- `TEAM-TO-REVIEW`: existe, mas precisa ser entendido/validado antes de ser usado (ex.: `updateMaterial` no frontend chama uma rota ainda em 501).
- `TODO-LEARNING`: melhoria opcional para estudo.

Esses marcadores **não aparecem na interface**; a tela só mostra mensagens de "ainda não disponível" onde algo está pendente.

## 4. Como alterar sem quebrar

1. Rode `npm test` antes de começar (deve estar verde) e depois de cada mudança.
2. Mude uma camada por vez: validator → service → controller → rota → serviço do frontend → tela.
3. Teste a API sozinha (Thunder Client) antes de ligar a tela.
4. Mudou o `schema.prisma`? Use `npm run db:migrate -- --name descricao` (cria migration) e **não edite migrations já aplicadas**.
5. Nunca altere saldo fora do fluxo de movimentações e nunca apague materiais com histórico (arquive).
6. Ao terminar uma tarefa: atualize o estado no plano, troque `test.todo` por testes reais e remova o marcador `TEAM-TO-IMPLEMENT` do que foi concluído.
