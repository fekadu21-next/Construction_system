-- Material Issuance & Store Usage: SIV/gate-pass fields on stock_movements,
-- RETURN movement type, and dispatch references on equipment_allocations.
-- Additive only; existing rows keep NULL dispatch metadata.

ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'RETURN';

ALTER TABLE "stock_movements"
  ADD COLUMN IF NOT EXISTS "sivNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "materialRequestId" TEXT,
  ADD COLUMN IF NOT EXISTS "materialRequestItemId" TEXT,
  ADD COLUMN IF NOT EXISTS "recipientName" TEXT,
  ADD COLUMN IF NOT EXISTS "binLocation" TEXT,
  ADD COLUMN IF NOT EXISTS "gatePassRef" TEXT,
  ADD COLUMN IF NOT EXISTS "costCode" TEXT;

CREATE INDEX IF NOT EXISTS "stock_movements_sivNumber_idx" ON "stock_movements"("sivNumber");
CREATE INDEX IF NOT EXISTS "stock_movements_materialRequestId_idx" ON "stock_movements"("materialRequestId");

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "stock_movements_materialRequestId_fkey"
  FOREIGN KEY ("materialRequestId") REFERENCES "material_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "stock_movements_materialRequestItemId_fkey"
  FOREIGN KEY ("materialRequestItemId") REFERENCES "material_request_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "equipment_allocations"
  ADD COLUMN IF NOT EXISTS "dispatchRef" TEXT,
  ADD COLUMN IF NOT EXISTS "gatePassRef" TEXT,
  ADD COLUMN IF NOT EXISTS "recipientName" TEXT;

CREATE INDEX IF NOT EXISTS "equipment_allocations_dispatchRef_idx" ON "equipment_allocations"("dispatchRef");
