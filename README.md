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
npm run db:seed                  # dados de demonstração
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

Os dados do seed são **fictícios, só para demonstração**.

## 4. Testes

```powershell
npm test
```

Antes de rodar, o script cria (se preciso) o banco `taco_test` no mesmo servidor e aplica as migrations nele. Seus dados de
desenvolvimento **não** são usados. São testes de integração (API + PostgreSQL real): validações, edição, filtros, duplicidade, arquivamento,
entradas/saídas/ajustes, rollback da transação, concorrência, solicitações, retiradas, compras, histórico, dashboard,
autenticação e permissões por perfil. **Os testes da versão consolidada ainda não foram executados** (ver
[`docs/CONSOLIDACAO.md`](docs/CONSOLIDACAO.md)).

Frontend: `cd frontend && npm run typecheck` e `npm run build`.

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

## 6. Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `docker: error during connect` / "pipe" no Windows | Docker Desktop não está aberto. Abra-o e aguarde. |
| `Can't reach database server at localhost:5432` | `node scripts/start.js` (ou `npm run db:up`); confira com `docker compose ps` se o serviço `db` está "healthy". Porta 5432 ocupada por outro PostgreSQL? Mude `POSTGRES_PORT` e a porta em `DATABASE_URL`. |
| `password authentication failed` | A senha do `.env` difere da usada quando o banco foi criado pela 1ª vez. Se **não há dados importantes**, recrie o volume (`docker compose down -v` — **apaga tudo**) e rode `db:up`, `db:deploy`, `db:seed`. |
| `DATABASE_URL não definida` | Rode `node scripts/start.js` (ele cria o `.env`) ou copie o `.env.example` para `.env`. |
| Frontend mostra "Não foi possível conectar ao servidor" | A API não está rodando (Terminal 1) ou está em outra porta. |
| "A porta 3333/5173 já está em uso" / `EADDRINUSE` | O TACO já está rodando em outro terminal (Ctrl+C nele) ou outro programa usa a porta. Para a API, mude `PORT` no `.env` (o script ajusta o proxy sozinho). |
| `npm` bloqueado no PowerShell ("a execução de scripts foi desabilitada") | Use `node scripts/start.js`, que não depende do `npm.ps1`; ou abra um terminal "Command Prompt" no VS Code. |
| Erro de versão do Node | Instale Node 22–24. |
| Alterou o `schema.prisma` e o código não enxerga os campos | `npx prisma generate` (e `npm run db:migrate -- --name descricao` para criar a migration). |
| Datas/gráfico em "dia errado" | Ajuste `APP_TIMEZONE` no `.env` (padrão `America/Sao_Paulo`). |

## 7. Git

```powershell
git init
git add .
git status        # confirme que .env e node_modules NÃO aparecem
git commit -m "chore: configurar ambiente inicial"
```

Branches: `main` estável + `feature/taco-0xx-descricao` por tarefa. Mais detalhes no plano de desenvolvimento (seção 5).

## 8. Documentação

- [`docs/PLANO_DE_DESENVOLVIMENTO.md`](docs/PLANO_DE_DESENVOLVIMENTO.md) — funcionalidades, estado, testes manuais e ideias de evolução
- [`docs/GUIA_DE_LEITURA_DO_CODIGO.md`](docs/GUIA_DE_LEITURA_DO_CODIGO.md) — onde está cada coisa
- [`docs/arquitetura.md`](docs/arquitetura.md) — decisões, modelo de dados, rotas
- [`docs/NOVAS_FUNCIONALIDADES.md`](docs/NOVAS_FUNCIONALIDADES.md) — solicitações, compras, histórico, login, perfis e rotas
- [`docs/CONSOLIDACAO.md`](docs/CONSOLIDACAO.md) — como as duas versões foram unificadas, conflitos e pendências
- [`DOCUMENTACAO_IA.md`](DOCUMENTACAO_IA.md) — uso de IA (preencher durante o desenvolvimento)
