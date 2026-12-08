# Documentação do uso de Inteligência Artificial

> Este documento descreve com transparência o que a IA fez e o que o grupo fez. As partes marcadas com **[PREENCHER]**
> devem ser completadas pelo grupo com fatos reais. Não registre aqui nada que não tenha acontecido.

## 1. Ferramenta utilizada

- **Claude (Anthropic)**, em conversa na interface web/app do Claude, com acesso a um ambiente Linux de execução de código. Modelo informado na sessão: Claude Sonnet 5.5.
- Datas: base parcial gerada em 24/10/2026; versão completa gerada na mesma data, a pedido do grupo.
- Integrantes do grupo: **[PREENCHER]**

## 2. Prompts utilizados

| # | Objetivo | Prompt |
|---|---|---|
| 1 | Gerar a base parcialmente implementada do TACO | "Prompt-Mestre — TACO" (documento anexado à conversa, seções 1 a 17). O texto completo deve ser arquivado pelo grupo: **[PREENCHER: colar/anexar o texto original]** |
| 2 | Enviar o esqueleto existente do projeto | Arquivo `Sistema_de_Gestão_-_Copia.rar` (estrutura de pastas e arquivos vazios) |
| 3 | Decidir a estrutura de pastas | Resposta do grupo: "mantenha o src/" |
| 4 | Continuar a execução | "Continuar" |
| 5 | Pedir a versão completa | "faça um totalmente funcional e pronto agora" (após receber a base parcial) |
| 6 | Continuar a execução | "Continuar" |
| 7 | Rodar tudo com um comando e documentar os comandos em um .txt à parte | "...quero só ter q rodar o comando no terminal do vs e tudo dar certo..." |

Novos prompts usados durante o desenvolvimento: **[PREENCHER]**

## 3. Arquivos gerados com auxílio da IA

Todos os arquivos abaixo foram **criados pela IA** na geração inicial. Nada foi escrito manualmente pelo grupo nesta etapa.

- Raiz: `package.json`, `prisma.config.ts`, `docker-compose.yml`, `.env.example`, `.gitignore`, `README.md`, este arquivo.
- `prisma/`: `schema.prisma`, `migrations/20261022000000_init/migration.sql`, `migrations/migration_lock.toml`, `seed.dev.js`, `seed-guard.js`.
- `src/`: `app.js`, `server.js`, `config/`, `errors/`, `middlewares/`, `validators/`, `services/`, `controllers/`, `routes/`.
- `prisma/migrations/20261024000000_unique_active_material_name/` (índice único parcial), `src/utils/dateUtils.js`.
- `scripts/start.js` (inicializador de um comando), `scripts/prepare-test-db.js`, `tests/materials.test.js`, `tests/materials-manage.test.js`, `tests/movements.test.js`, `tests/dashboard.test.js`, `tests/helpers/`.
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
| Versão completa entregue a pedido do grupo (edição, filtros, movimentações, arquivamento, gráfico, acessibilidade) | O prompt original reservava trabalho manual; depois o grupo pediu tudo pronto | [PREENCHER] |
| Saída com `updateMany` condicional dentro de transação | Evita condição de corrida sem bloqueio manual | [PREENCHER] |
| Filtro por situação do estoque em JavaScript | O `where` do Prisma não compara duas colunas; volume pequeno | [PREENCHER] |
| Índice único parcial `(categoryId, lower(name)) WHERE active` | Impede duplicados mesmo em cadastros simultâneos | [PREENCHER] |
| Arquivar em vez de excluir | Preserva o histórico | [PREENCHER] |
| Componentes shadcn/ui escritos à mão | O CLI do shadcn não estava acessível no ambiente da IA | [PREENCHER] |

## 5. Partes revisadas e alteradas manualmente

**[PREENCHER]** — a cada revisão: arquivo, o que foi entendido, o que foi mudado e por quê.

## 6. Problemas encontrados

Durante a geração (registrados pela IA):

1. No `.rar` original, todos os arquivos tinham 0 bytes e `prisma/schema.prisma` era uma **pasta** vazia (não um arquivo). Ela foi removida e substituída pelo arquivo real.
2. O ambiente da IA não tinha Docker e bloqueia o download dos binários do Prisma (`binaries.prisma.sh`). Consequências: o Docker Compose e o comando `prisma migrate deploy` **não puderam ser executados lá** (ver seção 8).
3. Um teste de busca com letras acentuadas falhou no PostgreSQL temporário usado na geração, porque a comparação sem diferenciar maiúsculas/minúsculas em caracteres acentuados depende da localidade (locale) do servidor. O teste passou a usar texto sem acentos. **Isso pode se comportar diferente no seu PostgreSQL**: busca insensível a acentos é uma sugestão de extra (TACO-014).

4. Um teste de rollback que usava `mock.method(prisma, "$transaction")` não funcionou no Prisma 7 (o método não é substituível). Foi trocado por uma falha real do banco (gatilho temporário que recusa a gravação da movimentação).
5. O primeiro teste de interface em jsdom falhou por falta de limpeza entre testes e seletores ambíguos — problemas do teste, não do sistema; foram corrigidos e os 6 fluxos passaram.

6. Ao rodar o `scripts/start.js` em uma máquina real, duas cópias do projeto (pastas diferentes) disputaram o nome fixo de container `taco_db` e a porta 5432 ("container name already in use"). Correção: o `docker-compose.yml` deixou de fixar `container_name`, e o `start.js` passou a parar (sem apagar dados) o banco de outra cópia do TACO que esteja usando a porta. Testado com um Docker simulado; não com o Docker real.
7. Na primeira execução real o script desistia cedo quando o Docker Desktop ainda estava iniciando; passou a esperar até 3 minutos e a mostrar a mensagem do Docker.

Durante o desenvolvimento do grupo: **[PREENCHER]**

## 7. Correções feitas pelos integrantes

**[PREENCHER]**

## 8. Testes executados e resultados

**Ambiente real dos testes (geração):** Node.js 22.22.2, npm 10.9.7, PostgreSQL **16.14 temporário** (pacote `embedded-postgres`, **não** o container Docker), Linux. Sem navegador.

| Comando / verificação | Resultado |
|---|---|
| `node --test --test-concurrency=1 "tests/**/*.test.js"` (backend), executado 3 vezes seguidas | **74 testes, 74 aprovados, 0 falhas** nas três execuções (inclui concorrência, cadastro simultâneo duplicado e rollback por falha real do banco) |
| `node prisma/seed.dev.js` | 6 categorias e 12 materiais; segunda execução é ignorada |
| `node scripts/prepare-test-db.js` | criou o banco `taco_test` e chamou `prisma migrate deploy` (ver ressalva abaixo) |
| `npx tsc --noEmit` e `npx vite build` (frontend) | sem erros; build concluído |
| `node scripts/start.js` em modo `TACO_SKIP_DOCKER=1`, a partir de uma pasta sem `.env` nem `node_modules` | Fluxo completo funcionou: `.env` gerado, instalação do backend e do frontend, migrations (ver ressalva), seed, API e interface no ar, proxy da interface chegando à API |
| `node scripts/start.js` sem Docker; segunda execução com o sistema já no ar; Ctrl+C | Mensagens de erro claras (Docker ausente; porta 3333 em uso) e encerramento limpo, com as portas liberadas |
| Fluxos de interface em **jsdom** contra a API real (teste temporário, **não incluído no projeto**) | 6 de 6 passaram: dashboard com gráficos, filtros e busca, cadastro e erro de duplicado, edição, arquivamento com confirmação, entrada, saída recusada por saldo insuficiente, saída aceita e página 404 |

**NÃO verificado pela IA (faça na sua máquina e registre aqui):**

- O trecho do `scripts/start.js` que usa o Docker (detectar o Docker, abrir o Docker Desktop no Windows, `docker compose up`, esperar o container `healthy`): foi escrito, mas só o caminho "Docker não encontrado" foi exercitado aqui.
- `docker compose up` / imagem `postgres:16-alpine` e o healthcheck.
- `npx prisma migrate deploy` e `npx prisma generate` com os binários reais. No ambiente da IA as duas migrations foram aplicadas executando o `migration.sql` direto no PostgreSQL, e o `generate` foi feito com o motor de migrations substituído (somente lá). Se `migrate deploy` ou `migrate dev` apontar diferença (por exemplo por causa do índice único parcial ou dos `CHECK` escritos à mão), avise.
- A **aparência real** das telas em um navegador (layout, responsividade, gráficos desenhados): a interface foi validada por tipos, build e simulação em jsdom, não visualmente.
- Execução no Windows/PowerShell.

Resultados dos testes na sua máquina: **[PREENCHER — comando, data, saída]**

## 9. Trabalho que ficou para o grupo

Não há funcionalidade pendente do escopo do prompt. Ficam para o grupo: executar e conferir tudo na sua máquina, **estudar e ser capaz de explicar o código**,
preencher este documento, criar o Kanban com prints reais e, se quiser, uma funcionalidade extra (TACO-014). Veja `docs/PLANO_DE_DESENVOLVIMENTO.md`.
