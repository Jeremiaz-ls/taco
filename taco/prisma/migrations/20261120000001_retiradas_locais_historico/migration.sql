-- Etapas 2, 3 e 5: retiradas/solicitações, locais predefinidos e histórico geral.

CREATE TYPE "UsageLocation" AS ENUM ('PATRIMONIAL', 'PCM', 'OUTROS');
CREATE TYPE "RequestStatus" AS ENUM ('PENDENTE', 'CONCLUIDA', 'CANCELADA');
CREATE TYPE "RequestMode" AS ENUM ('ANTECIPADA', 'IMEDIATA');
CREATE TYPE "HistoryKind" AS ENUM ('ENTRADA', 'RETIRADA_IMEDIATA', 'SOLICITACAO', 'CONFIRMACAO_RETIRADA', 'CANCELAMENTO', 'RECEBIMENTO_COMPRA', 'AJUSTE', 'COMPRA_SOLICITADA', 'COMPRA_STATUS');

-- Quantidade comprometida por solicitações pendentes.
ALTER TABLE "Material" ADD COLUMN "reservedQuantity" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "MaterialRequest" (
    "id" SERIAL NOT NULL,
    "materialId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDENTE',
    "mode" "RequestMode" NOT NULL,
    "collaborator" VARCHAR(120) NOT NULL,
    "requester" VARCHAR(120) NOT NULL,
    "location" "UsageLocation" NOT NULL,
    "locationOther" VARCHAR(120),
    "notes" VARCHAR(500),
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedDate" DATE,
    "withdrawnAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" VARCHAR(300),
    "createdByName" VARCHAR(120),
    "confirmedByName" VARCHAR(120),
    "cancelledByName" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MaterialRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HistoryEvent" (
    "id" SERIAL NOT NULL,
    "kind" "HistoryKind" NOT NULL,
    "materialId" INTEGER NOT NULL,
    "quantity" INTEGER,
    "performedBy" VARCHAR(120),
    "collaborator" VARCHAR(120),
    "requester" VARCHAR(120),
    "location" VARCHAR(120),
    "note" VARCHAR(500),
    "requestId" INTEGER,
    "purchaseId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HistoryEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MaterialRequest_status_requestedAt_idx" ON "MaterialRequest"("status", "requestedAt");
CREATE INDEX "MaterialRequest_materialId_idx" ON "MaterialRequest"("materialId");
CREATE INDEX "HistoryEvent_materialId_createdAt_idx" ON "HistoryEvent"("materialId", "createdAt");
CREATE INDEX "HistoryEvent_kind_createdAt_idx" ON "HistoryEvent"("kind", "createdAt");
CREATE INDEX "HistoryEvent_createdAt_idx" ON "HistoryEvent"("createdAt");

ALTER TABLE "MaterialRequest" ADD CONSTRAINT "MaterialRequest_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HistoryEvent" ADD CONSTRAINT "HistoryEvent_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HistoryEvent" ADD CONSTRAINT "HistoryEvent_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MaterialRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restrições escritas à mão: a consistência do estoque vale mesmo que o código falhe.
ALTER TABLE "Material" ADD CONSTRAINT "Material_reservedQuantity_nonnegative" CHECK ("reservedQuantity" >= 0);
-- Nunca comprometer mais do que existe fisicamente (impede duas solicitações sobre a mesma quantidade).
ALTER TABLE "Material" ADD CONSTRAINT "Material_reserved_within_current" CHECK ("reservedQuantity" <= "currentQuantity");
ALTER TABLE "MaterialRequest" ADD CONSTRAINT "MaterialRequest_quantity_positive" CHECK ("quantity" > 0);
-- "Outros" exige o texto do local; os locais predefinidos não aceitam texto livre.
ALTER TABLE "MaterialRequest" ADD CONSTRAINT "MaterialRequest_location_other_consistent" CHECK (
  ("location" = 'OUTROS' AND "locationOther" IS NOT NULL AND length(btrim("locationOther")) > 0)
  OR ("location" <> 'OUTROS' AND "locationOther" IS NULL)
);
ALTER TABLE "HistoryEvent" ADD CONSTRAINT "HistoryEvent_quantity_positive" CHECK ("quantity" IS NULL OR "quantity" > 0);
