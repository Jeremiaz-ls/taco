# TACO — Sistema de Controle de Estoque de Materiais de TI

Projeto acadêmico (Laboratório de Programação). Base **parcialmente implementada**: parte funciona e está testada, parte foi
deixada de propósito para o grupo implementar. O que falta está listado em [`docs/PLANO_DE_DESENVOLVIMENTO.md`](docs/PLANO_DE_DESENVOLVIMENTO.md).

**Stack:** Node.js 22–24 · Express 5 · Prisma 7 · PostgreSQL 16 (Docker) · React 19 + Vite + TypeScript · Tailwind CSS 4 · componentes no estilo shadcn/ui · Lucide · Recharts.

## 1. O que você precisa instalar (Windows)

- [Node.js](https://nodejs.org) 22, 23 ou 24 (`node -v`)
- [Git](https://git-scm.com) e [VS Code](https://code.visualstudio.com)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — **abra-o e espere ficar "running"** antes de continuar
- Thunder Client (extensão do VS Code) para testar a API

## 2. Primeira execução

Abra o terminal na pasta do projeto (no VS Code: `Terminal → Novo terminal`). No PowerShell:

```powershell
# 1) Variáveis de ambiente (o .env NÃO vai para o Git)
Copy-Item .env.example .env
#    Abra o .env e troque "troque_esta_senha" por uma senha sua — nos DOIS lugares
#    (POSTGRES_PASSWORD e dentro de DATABASE_URL).

# 2) Banco de dados PostgreSQL em Docker
npm run db:up

# 3) Dependências do backend (também gera o Prisma Client)
npm install

# 4) Tabelas (migrations) e dados de demonstração
npm run db:deploy
npm run db:seed

# 5) Dependências do frontend
cd frontend
npm install
cd ..
```

> Se você mudar a senha no `.env` **depois** da primeira vez que subiu o banco, o PostgreSQL continuará com a senha antiga
> (ela fica guardada no volume). Veja "Problemas comuns".

## 3. Executar o dia a dia

Use **dois terminais**:

```powershell
# Terminal 1 — API (reinicia sozinha ao salvar, via Nodemon)
npm run dev

# Terminal 2 — frontend
npm run frontend
```

| O quê | Endereço |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:3333/api (teste: http://localhost:3333/api/health) |
| Prisma Studio (ver o banco) | `npm run db:studio` |

### Parar e retomar

```powershell
npm run db:down      # para o banco; os DADOS CONTINUAM guardados no volume "taco_pgdata"
npm run db:up        # volta com os mesmos dados
```

⚠️ **Apagar os dados do banco** (`docker compose down -v`) remove o volume e **destrói todos os materiais e movimentações**.
Só faça isso de propósito; depois será preciso rodar `db:deploy` e `db:seed` de novo. Este projeto não usa esse comando em nenhum script.

## 4. Testes

```powershell
npm test
```

Antes de rodar, o script cria (se preciso) o banco `taco_test` no mesmo servidor e aplica as migrations nele. Seus dados de
desenvolvimento **não** são usados. Resultado esperado: testes passando e vários marcados como `todo` (as tarefas pendentes).
Os resultados efetivamente obtidos na criação do projeto estão registrados em [`DOCUMENTACAO_IA.md`](DOCUMENTACAO_IA.md).

Frontend: `cd frontend && npm run typecheck` e `npm run build`.

## 5. Testando a API (Thunder Client)

| Requisição | Corpo (JSON) | Esperado |
|---|---|---|
| `GET http://localhost:3333/api/materials` | — | 200 com a lista |
| `GET http://localhost:3333/api/materials?search=cabo` | — | 200, só itens com "cabo" |
| `GET http://localhost:3333/api/materials/1` | — | 200 / `.../999999` → 404 |
| `POST http://localhost:3333/api/materials` | `{"name":"Cabo USB-C 1 m","categoryId":1,"currentQuantity":5,"minimumQuantity":2,"unit":"UNIDADE"}` | 201 |
| `POST` com `{"name":"","currentQuantity":-1}` | — | 400 com `errors` por campo |
| `PUT http://localhost:3333/api/materials/1` | `{}` | 501 (pendente — TACO-004) |
| `POST http://localhost:3333/api/movements` | `{}` | 501 (pendente — TACO-006) |
| `GET http://localhost:3333/api/dashboard/summary` | — | 200 |

## 6. Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `docker: error during connect` / "pipe" no Windows | Docker Desktop não está aberto. Abra-o e aguarde. |
| `Can't reach database server at localhost:5432` | `npm run db:up`; confira com `docker ps` se `taco_db` está "healthy". Porta 5432 ocupada por outro PostgreSQL? Mude `POSTGRES_PORT` e a porta em `DATABASE_URL`. |
| `password authentication failed` | A senha do `.env` difere da usada quando o banco foi criado pela 1ª vez. Se **não há dados importantes**, recrie o volume (`docker compose down -v` — **apaga tudo**) e rode `db:up`, `db:deploy`, `db:seed`. |
| `DATABASE_URL não definida` | Você não criou o `.env` (passo 2.1). |
| Frontend mostra "Não foi possível conectar ao servidor" | A API não está rodando (Terminal 1) ou está em outra porta. |
| `EADDRINUSE: 3333` | Outra instância da API aberta. Feche-a ou mude `PORT` no `.env` e a porta do proxy em `frontend/vite.config.ts`. |
| Erro de versão do Node | Instale Node 22–24. |
| Alterou o `schema.prisma` e o código não enxerga os campos | `npx prisma generate` (e `npm run db:migrate -- --name descricao` para criar a migration). |

## 7. Git

```powershell
git init
git add .
git status        # confirme que .env e node_modules NÃO aparecem
git commit -m "chore: configurar ambiente inicial"
```

Branches: `main` estável + `feature/taco-0xx-descricao` por tarefa. Mais detalhes no plano de desenvolvimento (seção 5).

## 8. Documentação

- [`docs/PLANO_DE_DESENVOLVIMENTO.md`](docs/PLANO_DE_DESENVOLVIMENTO.md) — tarefas, estados, critérios e testes
- [`docs/GUIA_DE_LEITURA_DO_CODIGO.md`](docs/GUIA_DE_LEITURA_DO_CODIGO.md) — onde está cada coisa
- [`docs/arquitetura.md`](docs/arquitetura.md) — decisões, modelo de dados, rotas
- [`DOCUMENTACAO_IA.md`](DOCUMENTACAO_IA.md) — uso de IA (preencher durante o desenvolvimento)


## Novas funcionalidades
Retiradas e solicitações antecipadas, locais padronizados, compras, histórico geral, modo escuro e login com três perfis
(Administrador, Responsável pelo estoque e Colaborador). Detalhes, rotas, regras e comandos: [docs/NOVAS_FUNCIONALIDADES.md](docs/NOVAS_FUNCIONALIDADES.md).
Depois de migrar o banco, crie o primeiro administrador com `npm run create-admin -- "Nome" email "Senha"`.
