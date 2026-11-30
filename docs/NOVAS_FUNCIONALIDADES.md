# Novas funcionalidades (retiradas, compras, histórico, tema e login)

## Modelo de estoque
Cada material tem `currentQuantity` (saldo físico) e `reservedQuantity` (comprometido por solicitações PENDENTES).
`disponível = currentQuantity - reservedQuantity` (campo `availableQuantity` na API).

Todas as mudanças de saldo são `UPDATE` condicionais dentro de transação (ex.: `... WHERE saldo - comprometido >= quantidade`),
então duas requisições simultâneas nunca comprometem/retiram a mesma quantidade. Três `CHECK` no banco são a última barreira:
`reservedQuantity >= 0`, `reservedQuantity <= currentQuantity` e `quantity > 0`.

## API
| Método e rota | Perfis | O que faz |
|---|---|---|
| `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` | público / logado | sessão |
| `GET/POST/PATCH/DELETE /api/users` | ADMIN | gestão de usuários |
| `POST /api/requests` | ADMIN, COLABORADOR | solicitação antecipada (PENDENTE, compromete) |
| `POST /api/requests/:id/confirm` | ADMIN, ESTOQUISTA | confirma a entrega e baixa o saldo |
| `POST /api/requests/:id/cancel` | ADMIN | cancela e libera o comprometido |
| `POST /api/withdrawals` | ADMIN, ESTOQUISTA | retirada imediata |
| `GET /api/requests` (`status, materialId, collaborator, location, from, to`) | todos* | *colaborador só vê as próprias |
| `POST /api/movements` (`ENTRADA` / `AJUSTE`) | ENTRADA: ADMIN, ESTOQUISTA · AJUSTE: ADMIN | entradas e ajustes |
| `GET/POST /api/purchases`, `PATCH /api/purchases/:id/status`, `POST /api/purchases/:id/receive` | ADMIN, ESTOQUISTA | compras |
| `GET /api/history` (`kind, materialId, performedBy, collaborator, from, to`) | ADMIN, ESTOQUISTA | histórico geral |
| `GET /api/locations` | logado | locais padronizados |

Erros: 400 validação · 401 sem sessão · 403 sem permissão · 404 não encontrado · 409 regra de negócio (estoque insuficiente, já concluída...) · 429 muitas tentativas de login.

## Regras
* **Locais**: `PATRIMONIAL`, `PCM`, `OUTROS`. "Outros" exige o texto (validado na API e por `CHECK` no banco); os demais não aceitam texto livre.
* **Compras**: fluxo `SOLICITADA → EM_ANDAMENTO → AGUARDANDO_ENTREGA → RECEBIDA`; `CANCELADA` a partir de qualquer etapa aberta. `RECEBIDA` só pelo
  `/receive`, que muda o status e dá a entrada no estoque na mesma transação (uma única vez). Dias decorridos = dias de calendário desde a data da
  solicitação até hoje; compras recebidas/canceladas "congelam" a contagem na data do encerramento.
* **Histórico** (`HistoryEvent`): gravado na mesma transação de cada operação; não existe rota para editar ou apagar.
* **Quem fez**: `createdByName`/`confirmedByName`/`cancelledByName`/`performedBy` guardam o NOME do usuário autenticado (continuam mesmo se o usuário for excluído).
* **Senhas**: hash `scrypt` com salt (módulo `crypto` do Node, sem dependência nova). Sessões: token aleatório; só o SHA-256 dele fica no banco; logout, bloqueio, troca de perfil e troca de senha encerram sessões.
* **Matriz de permissões**: `src/auth/permissions.js` (única fonte; o frontend recebe a lista em `/auth/me`).

## Banco de dados / migrations
1. `20261120000001_retiradas_locais_historico` — `Material.reservedQuantity`, `MaterialRequest`, `HistoryEvent`, enums e CHECKs.
2. `20261120000002_compras` — `Purchase`, `PurchaseStatusLog`.
3. `20261120000003_usuarios_sessoes` — `User`, `Session`, `MaterialRequest.createdById`.

## Primeiro acesso (Windows, PowerShell)
```powershell
npm install
npm --prefix frontend install
npm run db:up
npm run db:migrate          # aplica as 3 migrations novas
npm run create-admin -- "Seu Nome" voce@empresa.com "UmaSenhaForte123"
npm run db:seed             # opcional: materiais de demonstração
npm run dev                 # API em http://localhost:3333
npm run frontend            # em outro terminal: http://localhost:5173
npm test                    # testes de integração (usa o banco taco_test)
```
