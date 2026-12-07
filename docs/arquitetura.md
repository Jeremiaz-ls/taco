# Arquitetura

## Decisões e justificativas

| Decisão | Motivo |
|---|---|
| `src/`, `prisma/` e `package.json` do **backend na raiz**; `frontend/` separado | Mantém a estrutura do esqueleto original do grupo. O prompt-mestre sugeria `backend/`; a separação frontend/backend exigida foi mantida (dois `package.json`, duas aplicações). |
| Backend em JavaScript (CommonJS), frontend em TypeScript | O prompt-mestre pede Express com `app.js` e React com TypeScript. |
| Express 5 | Erros lançados em funções `async` chegam sozinhos ao `errorHandler`, sem `try/catch` repetido. |
| Prisma 7 com driver adapter `pg` | Versão atual do Prisma; a URL do banco fica em `prisma.config.ts` e o cliente recebe um adapter. |
| Categoria como tabela (`Category`) | Dá integridade (FK), permite filtro e a distribuição no dashboard. |
| Arquivamento (`active`) em vez de exclusão | Preserva o histórico; `onDelete: Restrict` impede apagar material com movimentações. |
| `CHECK` no banco (saldo ≥ 0, quantidade > 0) | Última linha de defesa: mesmo que o código falhe, o banco recusa dados inválidos. Escritas à mão na migration porque o Prisma não as expressa. |
| Saldo inicial gera uma `ENTRADA` | O saldo sempre pode ser explicado pelo histórico. |
| Proxy do Vite para `/api` | O navegador usa uma só origem; sem problemas de CORS em desenvolvimento (o CORS também está configurado na API). |
| Componentes no estilo shadcn/ui copiados em `components/ui/` | É assim que o shadcn/ui funciona (código no seu projeto). Foram escritos à mão porque o CLI do shadcn depende de um registro online que não estava acessível no ambiente de criação; o resultado segue a mesma estrutura (`components.json`, `cn()`, variáveis CSS). |
| Índice único parcial escrito à mão (migration 2) | Garante contra cadastros simultâneos a regra de não duplicar nome ativo por categoria; o Prisma não expressa índice com `lower()` no schema. |
| Banco de testes separado (`taco_test`) | Os testes nunca tocam nos dados de desenvolvimento. |

## Modelo de dados

```
Category (id, name único)
   └─< Material (id, name, categoryId, currentQuantity, minimumQuantity, unit, description?, active, createdAt, updatedAt)
          └─< StockMovement (id, materialId, type ENTRADA|SAIDA, quantity, note?, createdAt)
```

## Regras de negócio importantes

- **Saldo só muda por movimentação.** A edição de material rejeita `currentQuantity`. O saldo inicial do cadastro gera uma `ENTRADA`.
- **Movimentação atômica.** `registerMovement` usa `prisma.$transaction`: atualiza o saldo e grava o histórico juntos; qualquer falha desfaz tudo.
- **Sem condição de corrida.** A saída é um `updateMany` com `where currentQuantity >= quantidade`; o PostgreSQL trava a linha, e a segunda saída simultânea reavalia o saldo já atualizado. Não existe "ler, conferir em JavaScript, gravar".
- **Sem duplicados.** Verificação amigável no service + índice único parcial no banco (`categoryId`, `lower(name)` onde `active = true`) para cadastros simultâneos.
- **Arquivar em vez de apagar.** Material arquivado some das listas e do dashboard, não aceita movimentações e libera o nome para reutilização.
- **Situação do estoque** (`src/services/stockStatus.js`): `OUT` saldo 0; `LOW` saldo > 0 e ≤ mínimo; `OK` acima do mínimo.
- **Datas no fuso da aplicação** (`APP_TIMEZONE`): filtros de período e o gráfico agrupam por dia local.

## API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | verificação de saúde |
| GET | `/api/categories` | categorias |
| GET | `/api/materials` | lista (`search`, `categoryId`, `status`, `sortBy`, `order`) |
| GET | `/api/materials/:id` | detalhe |
| POST | `/api/materials` | cadastro (201; 409 se duplicado) |
| PUT | `/api/materials/:id` | edição (sem saldo) |
| PATCH | `/api/materials/:id/archive` | arquivamento |
| GET | `/api/movements` | histórico (`materialId`, `type`, `from`, `to`, `limit`) |
| POST | `/api/movements` | entrada/saída (201; 400 saldo insuficiente; 404; 409 material arquivado) |
| GET | `/api/dashboard/summary` | indicadores |
| GET | `/api/dashboard/movements-by-period` | série diária de entradas e saídas (`days` 1–365) |

Erros seguem o formato `{ "message": "...", "errors": [{ "field": "...", "message": "..." }] }`.
Códigos usados: 200, 201, 400 (validação), 404 (inexistente/rota), 409 (conflito), 500 (inesperado).
