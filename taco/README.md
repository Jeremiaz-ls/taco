# TACO — Sistema de Controle de Estoque de Materiais de TI

Sistema web completo para controlar o estoque de materiais de TI: cadastro, edição, arquivamento, busca e filtros,
**entradas e saídas com controle de saldo**, **solicitações antecipadas e retiradas**, **compras**, **histórico geral**,
dashboard com gráficos, **modo escuro** e **login com três perfis**. Projeto acadêmico (Laboratório de Programação).

**Stack:** Node.js 22–24 · Express 5 · Prisma 7 · PostgreSQL 16 (Docker) · React 19 + Vite + TypeScript · Tailwind CSS 4 · componentes no estilo shadcn/ui · Lucide · Recharts.

## O que o sistema faz

- **Materiais:** cadastrar, editar (o saldo não é editável), arquivar com confirmação (nunca apaga histórico), impedir duplicados.
- **Busca e filtros:** por nome, categoria e situação do estoque (normal / baixo / sem estoque); ordenação por nome, saldo e data.
- **Movimentações:** entradas e saídas com observação; saída maior que o saldo é recusada; saldo e histórico são gravados na **mesma transação**; saídas simultâneas não geram saldo errado.
- **Histórico:** filtros por material, tipo e período.
- **Solicitações e retiradas:** reserva antecipada de materiais (compromete a quantidade sem baixar o saldo), confirmação de entrega, cancelamento e retirada imediata, com local de utilização padronizado (Patrimonial, PCM, Outros).
- **Compras:** acompanhamento por status, dias decorridos e recebimento que dá entrada no estoque uma única vez.
- **Histórico geral:** entradas, saídas, retiradas, solicitações, cancelamentos, compras e ajustes (imutável).
- **Acesso:** login, perfis Administrador / Responsável pelo estoque / Colaborador, senha inicial com **troca obrigatória** e modo claro/escuro.
- **Dashboard:** totais, itens com estoque baixo/zerado, materiais por categoria, movimentações recentes e gráfico de entradas e saídas (7, 30 ou 90 dias), com tabelas alternativas para leitores de tela.

## 1. O que você precisa instalar (Windows)

- [Node.js](https://nodejs.org) 22, 23 ou 24 (`node -v`)
- [Git](https://git-scm.com) e [VS Code](https://code.visualstudio.com)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — **abra-o e espere ficar "running"** antes de continuar
- Thunder Client (extensão do VS Code) para testar a API

## 2. Rodar o projeto (um comando só)

Abra a pasta do projeto no VS Code (`Arquivo → Abrir Pasta`, escolha a pasta que contém o `package.json`), abra o terminal (`Ctrl+'`) e rode:

```powershell
node scripts/start.js
```

(equivalente: `npm run taco`). Esse comando faz tudo, na ordem, e pode ser repetido quantas vezes quiser:

1. confere a versão do Node;
2. cria o `.env` com uma senha gerada, se ele não existir;
3. abre o Docker Desktop (se estiver fechado no Windows) e sobe o PostgreSQL 16;
4. instala as dependências do backend e do frontend (só quando necessário);
5. aplica as migrations e carrega os dados de demonstração (o seed só roda se o banco estiver sem materiais);
6. inicia a API e a interface e abre o navegador em **http://localhost:5173**.

Para parar: `Ctrl+C` no terminal. Para desligar também o banco: `node scripts/start.js --parar` (`npm run taco:parar`).
Os dados continuam guardados no volume `taco_pgdata` do Docker e voltam na próxima execução.

Opções: `--sem-navegador` (não abre o navegador) e `--ajuda`.
Quem já tem um PostgreSQL próprio pode usar `TACO_SKIP_DOCKER=1` (o script usa o `DATABASE_URL` do `.env`).

### Primeiro acesso

Na primeira execução o `.env` é criado com uma senha de administrador gerada e o terminal mostra o e-mail (`admin@taco.local`) e a
**senha inicial**. O sistema pede uma nova senha logo no primeiro login: até trocá-la, **o backend recusa todas as outras operações**.
Depois da troca, a `ADMIN_INITIAL_PASSWORD` do `.env` deixa de valer e pode ser apagada. Para criar/recuperar um administrador à mão:
`npm run create-admin -- "Nome" email@empresa.com "SenhaForte123"` (a troca no primeiro acesso também é exigida).
A política de senha é 10 a 128 caracteres, com letras e números. Perfis e permissões: [`docs/NOVAS_FUNCIONALIDADES.md`](docs/NOVAS_FUNCIONALIDADES.md).

## 3. Passo a passo manual (alternativa)

Só use se quiser entender cada etapa. No PowerShell:

```powershell
Copy-Item .env.example .env      # troque "troque_esta_senha" nos DOIS lugares (POSTGRES_PASSWORD e DATABASE_URL)
                                 # e defina ADMIN_INITIAL_PASSWORD (10+ caracteres, letras e números)
npm run db:up                    # PostgreSQL no Docker
npm install                      # backend (também gera o Prisma Client)
npm run db:deploy                # migrations
npm run db:seed                  # dados de demonstração (SÓ desenvolvimento: recusa produção)
npm run ensure-admin             # cria o administrador inicial (senha de ADMIN_INITIAL_PASSWORD, troca obrigatória)
cd frontend; npm install; cd ..
npm run dev                      # Terminal 1: API em http://localhost:3333/api
npm run frontend                 # Terminal 2: interface em http://localhost:5173
```

| O quê | Endereço |
|---|---|
| Interface | http://localhost:5173 |
| API | http://localhost:3333/api (teste: http://localhost:3333/api/health) |
| Prisma Studio (ver o banco) | `npm run db:studio` |

⚠️ **Apagar os dados do banco** (`docker compose down -v`) remove o volume e **destrói todos os materiais e movimentações**.
Nenhum script do projeto usa esse comando.

Os dados do seed são **fictícios, só para demonstração** (veja "Seeds por ambiente" abaixo).

## 4. Testes

```powershell
npm test                              # backend: integração (API + PostgreSQL real) e testes de módulos
npm --prefix frontend run typecheck   # TypeScript do frontend
npm --prefix frontend run build       # build de produção do frontend
```

Antes de rodar, o script (`pretest`) cria o banco `taco_test` no mesmo servidor, se ainda não existir, e aplica as migrations nele.
Seus dados de desenvolvimento **não** são usados. O PostgreSQL precisa estar no ar (`npm run db:up`).

O que a suíte cobre: validações, edição de materiais com **controle de versão (concorrência)**, filtros, duplicidade, arquivamento,
entradas/saídas/ajustes, rollback de transação, solicitações, retiradas, compras, histórico, dashboard, autenticação e permissões por perfil,
**cabeçalhos de segurança, requestId, limite de corpo, limite de login (429), logs sem dados sensíveis** e a proteção do seed.
Para rodar só um arquivo: `node --test tests/concurrency.test.js` (com o banco no ar). Os testes que não usam banco
(`tests/observability.test.js`, `tests/seed-guard.test.js`) rodam mesmo com o Docker desligado.

### Integração contínua (GitHub Actions)

O arquivo `.github/workflows/ci.yml` roda **a cada push** em `main`, `master` e `develop` e **a cada pull request**:

| Job | O que faz |
|---|---|
| **Backend** | sobe um PostgreSQL 16 descartável, aplica as migrations, confere o schema (informativo), cria o administrador inicial duas vezes (cria e depois não altera), confirma que o seed fictício é **recusado em produção** e roda `npm test` |
| **Frontend** | `npm ci`, verificação TypeScript e build de produção |

Qualquer etapa obrigatória que falhe deixa o job vermelho (✗). Não usa `.env` nem segredos do repositório: a senha do banco no workflow é de um
serviço que existe só durante a execução. **Para acompanhar:** no GitHub, aba **Actions** → execução mais recente → clique no job para ver o log de cada
etapa; em um pull request o resultado aparece na seção **Checks** (e dá para exigir CI verde em *Settings → Branches → Branch protection rules*).

## Seeds por ambiente

| Ambiente | Dados iniciais | Como |
|---|---|---|
| **Desenvolvimento** | materiais e categorias **fictícios** (demonstração) | `npm run db:seed` (ou `npm run taco`, que já faz isso) → `prisma/seed.dev.js` |
| **Teste** | nenhum seed: cada teste cria e apaga os próprios dados (prefixo exclusivo) no banco `taco_test` | `npm test` |
| **Produção** | **nenhum dado fictício.** Só o administrador inicial (não fictício; senha provisória com troca obrigatória) | `npm run ensure-admin` |

O seed fictício **recusa rodar** (`prisma/seed-guard.js`) quando `NODE_ENV=production`, quando o nome do banco contém `prod` ou quando o servidor de banco
não é local (`SEED_ALLOW_REMOTE=true` libera só servidores remotos de desenvolvimento/homologação; **nada libera produção**).
Nenhum script de inicialização (`start`, `dev`, `postinstall`, `db:deploy`, Docker Compose) executa seed; o `prisma db seed` aponta para o seed de desenvolvimento.
O seed também só age com o banco sem materiais.

## 5. Testando a API (Thunder Client)

Todas as rotas (exceto `/api/health` e `/api/auth/login`) exigem o cabeçalho `Authorization: Bearer <token>`; o token vem de
`POST /api/auth/login` com `{"email","password"}`. Rotas, perfis e erros: [`docs/NOVAS_FUNCIONALIDADES.md`](docs/NOVAS_FUNCIONALIDADES.md).

| Requisição | Corpo (JSON) | Esperado |
|---|---|---|
| `GET /api/materials` | — | 200 com a lista |
| `GET /api/materials?search=cabo&categoryId=1&status=LOW&sortBy=quantity&order=asc` | — | 200 (todos os parâmetros são opcionais; inválidos → 400) |
| `GET /api/materials/1` | — | 200 / `/999999` → 404 |
| `POST /api/materials` | `{"name":"Cabo USB-C 1 m","categoryId":1,"currentQuantity":5,"minimumQuantity":2,"unit":"UNIDADE"}` | 201 (repetir → 409) |
| `PUT /api/materials/1` | `{"name":"Cabo HDMI 2 m","categoryId":1,"minimumQuantity":6}` | 200 (enviar `currentQuantity` → 400) |
| `PATCH /api/materials/1/archive` | — | 200 (de novo → 404) |
| `POST /api/movements` | `{"materialId":1,"type":"SAIDA","quantity":2,"note":"Troca no financeiro"}` | 201 com o saldo novo; saída maior que o saldo disponível (saldo − comprometido) → 400. Tipos: `ENTRADA`, `SAIDA`, `AJUSTE` (com `direction` e motivo) |
| `GET /api/movements?materialId=1&type=SAIDA&from=2026-10-01&to=2026-10-31` | — | 200 |
| `GET /api/dashboard/summary` | — | 200 |
| `GET /api/dashboard/movements-by-period?days=30` | — | 200 (1 a 365 dias) |

## Segurança da API

| Proteção | Como funciona | Configuração (`.env`) |
|---|---|---|
| **Limite de tentativas de login** | no máximo 20 tentativas por IP a cada 15 min; passou disso → **HTTP 429** com `Retry-After`. Além disso, 8 falhas para o mesmo e-mail+IP também bloqueiam por 15 min | `LOGIN_RATE_MAX`, `LOGIN_RATE_WINDOW_MS` |
| **Cabeçalhos de segurança** | CSP restritiva, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-*`, `Cache-Control: no-store`, HSTS em produção; sem `X-Powered-By`. Implementado em `src/middlewares/securityHeaders.js`, equivalente ao padrão do Helmet, **sem dependência nova** | `NODE_ENV=production` liga o HSTS |
| **Limite de corpo** | corpo JSON acima de 100 KB → **HTTP 413** | `BODY_LIMIT` |
| **Autenticação e permissões** | token de sessão, permissões validadas no backend, troca obrigatória da senha inicial | — |

Atrás de proxy/balanceador defina `TRUST_PROXY` (ex.: `1`); sem isso todos os acessos pareceriam vir do IP do proxy. O limitador é em memória (uma instância da API);
com várias instâncias seria preciso um armazenamento compartilhado. Os cabeçalhos do **frontend** dependem de onde ele for hospedado (o Vite só serve o desenvolvimento).

## Logs e identificação de requisições

A API escreve **uma linha de JSON por evento** em stdout. Exemplo (acesso):

```json
{"time":"2026-12-07T19:50:11.317Z","level":"info","msg":"http_request","requestId":"6f1c…","method":"PUT","path":"/api/materials/12","route":"/api/materials/:id","status":200,"durationMs":14.2,"userId":3,"ip":"::1"}
```

* Toda resposta traz o cabeçalho **`X-Request-Id`**; as respostas de erro também o repetem no corpo (`requestId`). Se o cliente enviar um `X-Request-Id` seguro
  (8–64 caracteres `A-Z a-z 0-9 . _ -`), ele é reaproveitado; senão a API gera um UUID.
* Erros inesperados viram `{"level":"error","msg":"unhandled_error","requestId":…,"error":{"name","message","stack"}}` **no log**; o cliente recebe só
  `{"message":"Erro interno do servidor.","requestId":…}`. Para investigar, procure o `requestId` informado no log.
* Nunca são registrados: corpo das requisições, cabeçalhos, query string, senhas, tokens, hashes (campos sensíveis viram `[REDACTED]`).
* `LOG_LEVEL` = `debug`, `info` (padrão), `warn`, `error` ou `silent` (padrão nos testes). No PowerShell: `npm run dev | Select-String requestId`.

## Concorrência na edição de materiais

Cada material tem um número de **versão**. A tela de edição envia a versão que carregou; o backend só salva se ela ainda for a atual (um único `UPDATE … WHERE id AND version`,
atômico) e soma 1. Se outra pessoa salvou antes, a API responde **409 `VERSION_CONFLICT`**, nada é sobrescrito e a tela mostra um aviso com o botão
**Recarregar dados atuais**. O banco reforça a regra com um gatilho: nenhum `UPDATE` de nome, categoria, mínimo, unidade ou descrição passa sem somar 1 à versão.
Entradas, saídas e ajustes de saldo **não** mudam a versão (para não invalidar uma edição em andamento) e a edição nunca altera o saldo.

## 6. Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `docker: error during connect` / "pipe" no Windows | Docker Desktop não está aberto. Abra-o e aguarde. |
| `Can't reach database server at localhost:5432` | `node scripts/start.js` (ou `npm run db:up`); confira com `docker compose ps` se o serviço `db` está "healthy". Porta 5432 ocupada por outro PostgreSQL? Mude `POSTGRES_PORT` e a porta em `DATABASE_URL`. |
| `password authentication failed` | A senha do `.env` difere da usada quando o banco foi criado pela 1ª vez. Se **não há dados importantes**, recrie o volume (`docker compose down -v` — **apaga tudo**) e rode `db:up`, `db:deploy`, `db:seed`. |
| `NODE_ENV` em produção e o seed recusado | É o esperado: o seed fictício não roda em produção. Use `npm run ensure-admin` para o administrador. |
| `DATABASE_URL não definida` | Rode `node scripts/start.js` (ele cria o `.env`) ou copie o `.env.example` para `.env`. |
| Frontend mostra "Não foi possível conectar ao servidor" | A API não está rodando (Terminal 1) ou está em outra porta. |
| "A porta 3333/5173 já está em uso" / `EADDRINUSE` | O TACO já está rodando em outro terminal (Ctrl+C nele) ou outro programa usa a porta. Para a API, mude `PORT` no `.env` (o script ajusta o proxy sozinho). |
| `npm` bloqueado no PowerShell ("a execução de scripts foi desabilitada") | Use `node scripts/start.js`, que não depende do `npm.ps1`; ou abra um terminal "Command Prompt" no VS Code. |
| Erro de versão do Node | Instale Node 22–24. |
| Alterou o `schema.prisma` e o código não enxerga os campos | `npx prisma generate` (e `npm run db:migrate -- --name descricao` para criar a migration). |
| Datas/gráfico em "dia errado" | Ajuste `APP_TIMEZONE` no `.env` (padrão `America/Sao_Paulo`). |

## 7. Git

Revise e faça o commit (o `.env`, `node_modules` e `dist` estão no `.gitignore`):

```powershell
git status                 # confirme que .env e node_modules NÃO aparecem
git diff --check           # acusa espaços sobrando e marcadores de conflito
git add .
git commit -m "feat: aprimora segurança e confiabilidade do TACO"
```

Depois do primeiro push, acompanhe a execução na aba **Actions** do GitHub (seção "Integração contínua"). Branches: `main` estável + `feature/taco-0xx-descricao` por tarefa.

## 8. Documentação

- [`docs/PLANO_DE_DESENVOLVIMENTO.md`](docs/PLANO_DE_DESENVOLVIMENTO.md) — funcionalidades, estado, testes manuais e ideias de evolução
- [`docs/GUIA_DE_LEITURA_DO_CODIGO.md`](docs/GUIA_DE_LEITURA_DO_CODIGO.md) — onde está cada coisa
- [`docs/arquitetura.md`](docs/arquitetura.md) — decisões, modelo de dados, rotas
- [`docs/NOVAS_FUNCIONALIDADES.md`](docs/NOVAS_FUNCIONALIDADES.md) — solicitações, compras, histórico, login, perfis e rotas
- [`docs/CONSOLIDACAO.md`](docs/CONSOLIDACAO.md) — como as duas versões foram unificadas, conflitos e pendências
- [`DOCUMENTACAO_IA.md`](DOCUMENTACAO_IA.md) — uso de IA (preencher durante o desenvolvimento)
