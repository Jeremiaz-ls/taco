-- Impede dois materiais ATIVOS com o mesmo nome (sem diferenciar maiúsculas/minúsculas) na mesma categoria.
-- Índice escrito à mão: o schema.prisma não expressa índices parciais com expressão (lower(...)).
-- Materiais arquivados (active = false) não entram na regra, então o nome pode ser reutilizado depois.
CREATE UNIQUE INDEX "Material_categoryId_lower_name_active_key"
  ON "Material" ("categoryId", lower("name"))
  WHERE "active" = true;
