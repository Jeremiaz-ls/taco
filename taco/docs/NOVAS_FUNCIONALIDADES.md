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
| `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` · `POST /api/auth/change-password` | público / logado | sessão (as três últimas funcionam mesmo com senha provisória) |
| `GET/POST/PATCH/DELETE /api/users` | ADMIN | gestão de usuários |
| `POST /api/requests` | ADMIN, COLABORADOR | solicitação antecipada (PENDENTE, compromete) |
| `POST /api/requests/:id/confirm` | ADMIN, ESTOQUISTA | confirma a entrega e baixa o saldo |
| `POST /api/requests/:id/cancel` | ADMIN | cancela e libera o comprometido |
| `POST /api/withdrawals` | ADMIN, ESTOQUISTA | retirada imediata |
| `GET /api/requests` (`status, materialId, collaborator, location, from, to`) | todos* | *colaborador só vê as próprias |
| `POST /api/movements` (`ENTRADA` / `SAIDA` / `AJUSTE`) | ENTRADA e SAIDA: ADMIN, ESTOQUISTA · AJUSTE: ADMIN | entrada, saída simples e ajuste de estoque. A saída nunca invade a quantidade comprometida |
| `GET /api/movements` | ADMIN, ESTOQUISTA | livro-razão do saldo (filtros `materialId, type, from, to, limit`) |
| `PUT /api/materials/:id` · `PATCH /api/materials/:id/archive` | ADMIN | edição (exige `version`; saldo protegido; 409 `VERSION_CONFLICT` se desatualizada) e arquivamento (bloqueado se houver quantidade comprometida) |
| `GET /api/dashboard/summary` · `GET /api/dashboard/movements-by-period?days=` | ADMIN, ESTOQUISTA | indicadores e gráfico |
| `GET/POST /api/purchases`, `PATCH /api/purchases/:id/status`, `POST /api/purchases/:id/receive` | ADMIN, ESTOQUISTA | compras |
| `GET /api/history` (`kind, materialId, performedBy, collaborator, from, to`) | ADMIN, ESTOQUISTA | histórico geral |
| `GET /api/locations` | logado | locais padronizados |

Saída simples (`/movements`, sem colaborador/local) e retirada (`/withdrawals`, com colaborador, requisitante e local) coexistem. Contratos de erro: saldo insuficiente em `/movements` = **400** (campo `quantity`); em `/withdrawals` e nas solicitações = **409**.

Erros: 413 corpo maior que `BODY_LIMIT`. Toda resposta tem `X-Request-Id` e os erros repetem `requestId` no corpo.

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
0. `20261024000000_unique_active_material_name` — (versão alternativa) índice único parcial: nome de material ativo único por categoria, sem diferenciar maiúsculas.
1. `20261120000001_retiradas_locais_historico` — `Material.reservedQuantity`, `MaterialRequest`, `HistoryEvent`, enums e CHECKs.
2. `20261120000002_compras` — `Purchase`, `PurchaseStatusLog`.
3. `20261120000003_usuarios_sessoes` — `User`, `Session`, `MaterialRequest.createdById`.
4. `20261201000001_historico_saida` — valor `SAIDA` no enum `HistoryKind`.
5. `20261201000002_troca_obrigatoria_senha` — `User.mustChangePassword`, `User.passwordChangedAt`.
6. `20261202000001_material_version` — `Material.version` (+ CHECK `version >= 1`) e gatilho que exige somar 1 à versão em qualquer edição de dados cadastrais.

A migration 0 tem data anterior às demais: quem já aplicou as migrations da versão `taco-main` recebe a 0 como migration pendente
(`migrate deploy` aplica; `migrate dev` pode pedir confirmação). **Se já existirem dois materiais ativos com o mesmo nome na mesma
categoria, a migration 0 falha**: veja `docs/CONSOLIDACAO.md` para a consulta que os localiza.

## Senha provisória
Usuários criados (ou com senha redefinida) por um administrador, e o administrador inicial, têm `mustChangePassword = true`. Enquanto for
verdade, o **backend** responde `403` com `code: "PASSWORD_CHANGE_REQUIRED"` a toda rota, exceto `/auth/me`, `/auth/logout` e `/auth/change-password`.
A troca exige a senha atual, a nova (10–128 caracteres, com letra e número, diferente da atual) e encerra as outras sessões do usuário.

## Primeiro acesso (Windows, PowerShell)
```powershell
node scripts/start.js       # caminho mais simples: faz tudo abaixo e abre o navegador
# ou, passo a passo:
npm install
npm --prefix frontend install
npm run db:up
npm run db:deploy           # aplica as migrations
npm run ensure-admin         # administrador inicial com ADMIN_INITIAL_PASSWORD do .env (troca obrigatória)
npm run db:seed             # opcional: materiais de demonstração
npm run dev                 # API em http://localhost:3333
npm run frontend            # em outro terminal: http://localhost:5173
npm test                    # testes de integração (usa o banco taco_test)
```
