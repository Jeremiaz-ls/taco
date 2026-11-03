# Documentação do uso de Inteligência Artificial

> Este documento descreve com transparência o que a IA fez e o que o grupo fez. As partes marcadas com **[PREENCHER]**
> devem ser completadas pelo grupo com fatos reais. Não registre aqui nada que não tenha acontecido.

## 1. Ferramenta utilizada

- **Claude (Anthropic)**, em conversa na interface web/app do Claude, com acesso a um ambiente Linux de execução de código. Modelo informado na sessão: Claude Sonnet 5.5.
- Data da geração da base: 24/10/2026.
- Integrantes do grupo: **[PREENCHER]**

## 2. Prompts utilizados

| # | Objetivo | Prompt |
|---|---|---|
| 1 | Gerar a base parcialmente implementada do TACO | "Prompt-Mestre — TACO" (documento anexado à conversa, seções 1 a 17). O texto completo deve ser arquivado pelo grupo: **[PREENCHER: colar/anexar o texto original]** |
| 2 | Enviar o esqueleto existente do projeto | Arquivo `Sistema_de_Gestão_-_Copia.rar` (estrutura de pastas e arquivos vazios) |
| 3 | Decidir a estrutura de pastas | Resposta do grupo: "mantenha o src/" |
| 4 | Continuar a execução | "Continuar" |

Novos prompts usados durante o desenvolvimento: **[PREENCHER]**

## 3. Arquivos gerados com auxílio da IA

Todos os arquivos abaixo foram **criados pela IA** na geração inicial. Nada foi escrito manualmente pelo grupo nesta etapa.

- Raiz: `package.json`, `prisma.config.ts`, `docker-compose.yml`, `.env.example`, `.gitignore`, `README.md`, este arquivo.
- `prisma/`: `schema.prisma`, `migrations/20261022000000_init/migration.sql`, `migrations/migration_lock.toml`, `seed.js`.
- `src/`: `app.js`, `server.js`, `config/`, `errors/`, `middlewares/`, `validators/`, `services/`, `controllers/`, `routes/`.
- `scripts/prepare-test-db.js`, `tests/materials.test.js`, `tests/pending.test.js`, `tests/helpers/testEnv.js`.
- `frontend/`: toda a aplicação (configuração, `src/` completo, componentes no estilo shadcn/ui).
- `docs/`: `PLANO_DE_DESENVOLVIMENTO.md`, `GUIA_DE_LEITURA_DO_CODIGO.md`, `arquitetura.md`.

Arquivos modificados manualmente pelo grupo: **[PREENCHER]**

## 4. Decisões técnicas sugeridas pela IA (e avaliação do grupo)

| Decisão | Motivo apresentado pela IA | Avaliação do grupo |
|---|---|---|
| Manter `src/` do backend na raiz e `frontend/` separado | Preserva o esqueleto do grupo | [PREENCHER] |
| Prisma 7 com adapter `pg` | Versão atual do Prisma | [PREENCHER] |
| Categoria como tabela própria | Integridade e filtros | [PREENCHER] |
| `CHECK` no banco para saldo ≥ 0 | Defesa em profundidade | [PREENCHER] |
| Saldo inicial gera uma ENTRADA no histórico | Saldo sempre explicável | [PREENCHER] |
| Edição, filtros e movimentações deixados como pendentes | Atender à regra de trabalho manual do grupo | [PREENCHER] |
| Componentes shadcn/ui escritos à mão | O CLI do shadcn não estava acessível no ambiente da IA | [PREENCHER] |

## 5. Partes revisadas e alteradas manualmente

**[PREENCHER]** — a cada revisão: arquivo, o que foi entendido, o que foi mudado e por quê.

## 6. Problemas encontrados

Durante a geração (registrados pela IA):

1. No `.rar` original, todos os arquivos tinham 0 bytes e `prisma/schema.prisma` era uma **pasta** vazia (não um arquivo). Ela foi removida e substituída pelo arquivo real.
2. O ambiente da IA não tinha Docker e bloqueia o download dos binários do Prisma (`binaries.prisma.sh`). Consequências: o Docker Compose e o comando `prisma migrate deploy` **não puderam ser executados lá** (ver seção 8).
3. Um teste de busca com letras acentuadas falhou no PostgreSQL temporário usado na geração, porque a comparação sem diferenciar maiúsculas/minúsculas em caracteres acentuados depende da localidade (locale) do servidor. O teste passou a usar texto sem acentos. **Isso pode se comportar diferente no seu PostgreSQL**: busca insensível a acentos é uma sugestão de extra (TACO-014).

Durante o desenvolvimento do grupo: **[PREENCHER]**

## 7. Correções feitas pelos integrantes

**[PREENCHER]**

## 8. Testes executados e resultados

**Ambiente real dos testes (geração):** Node.js 22.22.2, npm 10.9.7, PostgreSQL **16.14 temporário** (pacote `embedded-postgres`, **não** o container Docker), Linux. Sem navegador.

| Comando | Resultado |
|---|---|
| `node --test --test-concurrency=1 "tests/**/*.test.js"` (backend) | **40 testes: 25 aprovados, 0 falhas, 15 `todo`** (pendentes de propósito, não contam como aprovados) |
| `node prisma/seed.js` executado duas vezes | 1ª: "6 categorias e 12 materiais"; 2ª: "Seed ignorado" (idempotente) |
| `node src/server.js` + chamadas `curl` | `/api/health` 200; listagem 200 (12 itens); busca; `POST` válido 201; `POST` inválido 400 com erros por campo; `PUT /api/materials/1` 501; `POST /api/movements` 501; dashboard 200 |
| `npx tsc --noEmit` (frontend) | sem erros |
| `npx vite build` (frontend) | build concluído |
| `npx vite` + `curl` em `:5173` | página servida (200) e proxy `/api` chegando à API |
| `node scripts/prepare-test-db.js` | criou o banco `taco_test` e chamou o `migrate deploy` (veja a ressalva abaixo) |

**NÃO verificado pela IA (faça na sua máquina e registre aqui):**

- `docker compose up` / imagem `postgres:16-alpine` e o healthcheck.
- `npx prisma migrate deploy` e `npx prisma generate` com os binários reais. No ambiente da IA a migration foi aplicada executando o `migration.sql` diretamente no PostgreSQL, e o `generate` foi feito com o motor de migrations substituído (somente nesse ambiente). Se `migrate deploy` reclamar de qualquer diferença, avise.
- A aparência e o comportamento das telas em um navegador (nenhum navegador estava disponível: o frontend foi validado por tipos, build e chamadas HTTP, **não visualmente**).
- Execução no Windows/PowerShell.

Resultados dos testes na sua máquina: **[PREENCHER — comando, data, saída]**

## 9. Trabalho que ficou para o grupo

Veja `docs/PLANO_DE_DESENVOLVIMENTO.md`: TACO-004 a TACO-014. Em resumo: edição de materiais, filtros e ordenação, **entradas e saídas com transação e controle de concorrência**, validação de duplicidade, gráfico de movimentações, filtros do histórico, testes adicionais, arquivamento, acessibilidade e uma funcionalidade extra.
