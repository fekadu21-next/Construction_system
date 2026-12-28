-- Extend equipment_plan_items with activity linkage, cost, dates and lifecycle status
ALTER TABLE "equipment_plan_items"
  ADD COLUMN IF NOT EXISTS "activityId" text REFERENCES "activities"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "activityName" text,
  ADD COLUMN IF NOT EXISTS "estimatedCost" numeric(14,2),
  ADD COLUMN IF NOT EXISTS "startDate" date,
  ADD COLUMN IF NOT EXISTS "endDate" date,
  ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'ACTIVE';

CREATE INDEX IF NOT EXISTS "equipment_plan_items_activityId_idx" ON "equipment_plan_items"("activityId");
CREATE INDEX IF NOT EXISTS "equipment_plan_items_status_idx" ON "equipment_plan_items"("status");

-- Allow SE usage logs to capture equipment condition at time of use
ALTER TABLE "equipment_usage_logs"
  ADD COLUMN IF NOT EXISTS "condition" text;
