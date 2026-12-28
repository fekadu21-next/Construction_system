-- Extend workforce_plan_items with scheduling, rate and linkage fields
ALTER TABLE "workforce_plan_items"
  ADD COLUMN IF NOT EXISTS "estimatedDailyRate" numeric(12,2),
  ADD COLUMN IF NOT EXISTS "startDate" date,
  ADD COLUMN IF NOT EXISTS "endDate" date,
  ADD COLUMN IF NOT EXISTS "milestoneId" text REFERENCES "milestones"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "activityId" text REFERENCES "activities"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'PLANNED';

CREATE INDEX IF NOT EXISTS "workforce_plan_items_status_idx" ON "workforce_plan_items"("status");
CREATE INDEX IF NOT EXISTS "workforce_plan_items_milestoneId_idx" ON "workforce_plan_items"("milestoneId");
CREATE INDEX IF NOT EXISTS "workforce_plan_items_activityId_idx" ON "workforce_plan_items"("activityId");

-- Track actual worker assignments to project / activity
CREATE TABLE IF NOT EXISTS "workforce_assignments" (
  "id" text PRIMARY KEY,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "activityId" text REFERENCES "activities"("id") ON DELETE SET NULL,
  "employeeId" text NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
  "trade" text NOT NULL,
  "startDate" date NOT NULL,
  "endDate" date,
  "dailyRate" numeric(12,2),
  "notes" text,
  "assignedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "workforce_assignments_projectId_idx" ON "workforce_assignments"("projectId");
CREATE INDEX IF NOT EXISTS "workforce_assignments_activityId_idx" ON "workforce_assignments"("activityId");
CREATE INDEX IF NOT EXISTS "workforce_assignments_employeeId_idx" ON "workforce_assignments"("employeeId");

-- Add scheduling/priority metadata to resource_requests
ALTER TABLE "resource_requests"
  ADD COLUMN IF NOT EXISTS "startDate" date,
  ADD COLUMN IF NOT EXISTS "endDate" date,
  ADD COLUMN IF NOT EXISTS "priority" text NOT NULL DEFAULT 'NORMAL';

CREATE INDEX IF NOT EXISTS "resource_requests_priority_idx" ON "resource_requests"("priority");
