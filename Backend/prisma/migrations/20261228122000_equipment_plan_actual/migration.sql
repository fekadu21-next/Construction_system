-- Track actual cost per equipment plan line (planned vs actual; does not alter project budget)
ALTER TABLE "equipment_plan_items"
  ADD COLUMN IF NOT EXISTS "actualCost" numeric(14,2) NOT NULL DEFAULT 0;
