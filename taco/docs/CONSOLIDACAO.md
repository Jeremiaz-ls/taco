# Consolidação das duas versões do TACO

## Origem de cada parte
| Área | `taco-main` | versão alternativa (`taco.zip`) | Resultado unificado |
|---|---|---|---|
| Login, perfis, sessões | ✔ | — | de `taco-main` + troca obrigatória de senha (nova) |
| Solicitações, retiradas, locais | ✔ | — | de `taco-main` |
| Compras, histórico geral | ✔ | — | de `taco-main` |
| Modo escuro | ✔ | — | de `taco-main` (telas da alternativa ajustadas às variáveis de cor) |
| Edição e arquivamento de materiais | 501 (pendente) | ✔ | da alternativa + regras de comprometido/histórico |
| Filtros e ordenação de materiais | — | ✔ | da alternativa |
| Índice contra nomes duplicados | — | ✔ | migration `20261024000000` mantida sem alteração |
| Entradas e saídas (`POST /movements`) | só ENTRADA/AJUSTE | ENTRADA/SAIDA | ENTRADA, SAIDA e AJUSTE, reservando o comprometido |
| Gráfico por período, dashboard | — | ✔ | da alternativa (cores por variável de tema) |
| Datas por fuso (`APP_TIMEZONE`) | fuso do servidor | ✔ | da alternativa, aplicada também a filtros e compras |
| Acessibilidade do layout (pular conteúdo, foco, título) | — | ✔ | da alternativa |
| Launcher `scripts/start.js` | — | ✔ | da alternativa + senha inicial do admin |
| `docker-compose.yml` | `container_name` fixo | sem `container_name` | o da alternativa (duas pastas não disputam o mesmo nome) |
| Testes | auth, solicitações, compras | materiais, movimentos, dashboard | todos, com autenticação nos auxiliares |

## Decisões de conflito
* **Saída simples × retirada:** `POST /movements` (SAIDA) e `POST /withdrawals` coexistem. A primeira não exige colaborador/local; a segunda sim.
  As duas respeitam `saldo − comprometido`. Saldo insuficiente: 400 em `/movements` (contrato da alternativa), 409 nas demais.
* **Tipo `AJUSTE`:** passou a ser válido em `/movements`; o teste da alternativa que o usava como "tipo inválido" agora usa `TRANSFERENCIA`.
* **`pending.test.js`:** só tinha `test.todo` das tarefas TACO-004/005/007/011, que agora têm testes reais em `materials-manage.test.js`. Foi removido por isso.
* **Arquivar material:** recusa (409) se houver quantidade comprometida.
* **Banco:** uma só configuração (`.env` → `DATABASE_URL`, Docker, Prisma e API). Nada é recriado nem apagado pelos scripts.

## Consulta para achar duplicados antes de migrar (migration 0)
```sql
SELECT "categoryId", lower("name") AS nome, count(*) FROM "Material"
 WHERE "active" = true GROUP BY 1, 2 HAVING count(*) > 1;
```
Resolva (renomeie ou arquive um deles) antes de rodar `npm run db:deploy`.

## Segunda rodada (robustez e segurança)
Concorrência otimista na edição (`Material.version`), logs JSON com `requestId`, limite de login por IP (429), cabeçalhos de segurança, limite de corpo (413),
seeds separados com proteção contra produção e CI no GitHub Actions. Decisão: cabeçalhos e limitador foram escritos sem Helmet/`express-rate-limit`
porque novas dependências exigiriam regenerar o `package-lock.json` (o `npm ci` do CI falharia com o lock desatualizado). Trocar depois é simples: ambos ficam em
`src/middlewares/`. Detalhes no README (seções "Segurança da API", "Logs", "Concorrência" e "Seeds por ambiente").

## Ainda NÃO feito (da especificação de evolução)
Busca sem acentos (`unaccent`), backup/restauração, paginação e ordenação no backend, filtros na URL, skeleton/toasts, tabelas em cartões no celular,
ações em lote, tela de arquivados, auditoria Lighthouse/axe, divisão do bundle, estorno e ajuste de inventário por contagem, quantidades decimais,
sugestão de reposição, alertas, importação/exportação (CSV/XLSX/PDF), campos extras de material, equipamentos patrimoniais,
testes de frontend (Vitest) e end-to-end (Playwright).

## Verificações que dependem do seu ambiente (não foi possível executar aqui)
* `npm run taco` (ou `npm run db:deploy`) em um banco novo **e** em um banco que já tenha as migrations de uma das versões.
* `npx prisma migrate dev` / `prisma migrate diff`: confirmar que o Prisma não tenta recriar nem apagar o índice parcial (`lower(name)`) e as restrições CHECK
  escritas à mão. Não há como afirmar o comportamento sem rodar.
* `npm test` e `npm --prefix frontend run typecheck && npm --prefix frontend run build`.
