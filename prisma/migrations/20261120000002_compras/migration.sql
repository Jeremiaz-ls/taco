-- Etapa 4: acompanhamento de compras.
CREATE TYPE "PurchaseStatus" AS ENUM ('SOLICITADA', 'EM_ANDAMENTO', 'AGUARDANDO_ENTREGA', 'RECEBIDA', 'CANCELADA');

CREATE TABLE "Purchase" (
    "id" SERIAL NOT NULL,
    "materialId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "requestedAt" DATE NOT NULL,
    "requestedBy" VARCHAR(120) NOT NULL,
    "supplier" VARCHAR(120),
    "expectedDelivery" DATE,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'SOLICITADA',
    "notes" VARCHAR(500),
    "receivedAt" TIMESTAMP(3),
    "receivedQuantity" INTEGER,
    "receivedBy" VARCHAR(120),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PurchaseStatusLog" (
    "id" SERIAL NOT NULL,
    "purchaseId" INTEGER NOT NULL,
    "fromStatus" "PurchaseStatus",
    "toStatus" "PurchaseStatus" NOT NULL,
    "changedBy" VARCHAR(120),
    "note" VARCHAR(300),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PurchaseStatusLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Purchase_status_requestedAt_idx" ON "Purchase"("status", "requestedAt");
CREATE INDEX "Purchase_materialId_idx" ON "Purchase"("materialId");
CREATE INDEX "PurchaseStatusLog_purchaseId_createdAt_idx" ON "PurchaseStatusLog"("purchaseId", "createdAt");

ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseStatusLog" ADD CONSTRAINT "PurchaseStatusLog_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_receivedQuantity_positive" CHECK ("receivedQuantity" IS NULL OR "receivedQuantity" > 0);
-- Recebida <=> tem data e quantidade de recebimento (garante entrada única e rastreável).
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_received_consistent" CHECK (
  ("status" = 'RECEBIDA' AND "receivedAt" IS NOT NULL AND "receivedQuantity" IS NOT NULL)
  OR ("status" <> 'RECEBIDA' AND "receivedAt" IS NULL AND "receivedQuantity" IS NULL)
);
