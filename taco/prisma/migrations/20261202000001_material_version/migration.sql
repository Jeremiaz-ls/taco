-- Concorrência otimista na edição de materiais.
-- Materiais existentes começam na versão 1. Movimentações de saldo NÃO mudam a versão (só a edição
-- dos dados cadastrais), para que registrar uma entrada/saída não invalide uma edição em andamento.
ALTER TABLE "Material" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Material" ADD CONSTRAINT "Material_version_positive" CHECK ("version" >= 1);

-- Barreira no próprio banco: qualquer UPDATE que mude dados cadastrais (nome, categoria, mínimo,
-- unidade ou descrição) PRECISA subir a versão em exatamente 1. Assim, nenhum caminho de código
-- (nem SQL manual) consegue gravar uma edição sem passar pelo controle de versão.
-- Atualizações de saldo (currentQuantity/reservedQuantity) e de "active" não são afetadas.
CREATE OR REPLACE FUNCTION taco_material_require_version_bump() RETURNS trigger AS $$
BEGIN
  IF (NEW."name", NEW."categoryId", NEW."minimumQuantity", NEW."unit", NEW."description")
     IS DISTINCT FROM
     (OLD."name", OLD."categoryId", OLD."minimumQuantity", OLD."unit", OLD."description")
     AND NEW."version" <> OLD."version" + 1 THEN
    RAISE EXCEPTION 'Edição de material exige incrementar a versão (versão atual %, recebida %).', OLD."version", NEW."version"
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Material_require_version_bump"
  BEFORE UPDATE ON "Material"
  FOR EACH ROW EXECUTE FUNCTION taco_material_require_version_bump();
