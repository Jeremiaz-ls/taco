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
| Banco de testes separado (`taco_test`) | Os testes nunca tocam nos dados de desenvolvimento. |

## Modelo de dados

```
Category (id, name único)
   └─< Material (id, name, categoryId, currentQuantity, minimumQuantity, unit, description?, active, createdAt, updatedAt)
          └─< StockMovement (id, materialId, type ENTRADA|SAIDA, quantity, note?, createdAt)
```

## API

| Método | Rota | Estado |
|---|---|---|
| GET | `/api/health` | implementada |
| GET | `/api/categories` | implementada |
| GET | `/api/materials?search=` | implementada (outros filtros: TACO-005) |
| GET | `/api/materials/:id` | implementada |
| POST | `/api/materials` | implementada |
| PUT | `/api/materials/:id` | **501** — TACO-004 |
| GET | `/api/movements?limit=` | implementada |
| POST | `/api/movements` | **501** — TACO-006 |
| GET | `/api/dashboard/summary` | implementada |

Erros seguem o formato `{ "message": "...", "errors": [{ "field": "...", "message": "..." }] }`.
Códigos usados: 200, 201, 400 (validação), 404 (inexistente/rota), 501 (não implementado), 500 (inesperado).
