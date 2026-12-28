-- Add rental transportation cost and fuel price to equipment for cost tracking
ALTER TABLE "equipment"
  ADD COLUMN IF NOT EXISTS "rentalTransportationCost" numeric(14,2),
  ADD COLUMN IF NOT EXISTS "fuelPricePerLiter" numeric(10,2);

CREATE INDEX IF NOT EXISTS "equipment_ownership_idx" ON "equipment"("ownership");
