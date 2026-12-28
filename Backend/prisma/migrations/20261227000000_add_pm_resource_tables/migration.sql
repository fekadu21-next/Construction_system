CREATE TABLE IF NOT EXISTS "activities" (
  "id" text PRIMARY KEY,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "milestoneId" text NOT NULL REFERENCES "milestones"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "description" text,
  "priority" text NOT NULL DEFAULT 'MEDIUM',
  "status" text NOT NULL DEFAULT 'PENDING_ACCEPTANCE',
  "plannedStartDate" date,
  "plannedEndDate" date,
  "plannedQuantity" numeric(12,3),
  "quantityUnit" text,
  "isMeasurable" boolean NOT NULL DEFAULT true,
  "completionCriteria" text,
  "requiredMaterials" text,
  "requiredEquipment" text,
  "requiredWorkforce" text,
  "progressPercent" integer NOT NULL DEFAULT 0,
  "leadAssigneeId" text REFERENCES "users"("id") ON DELETE SET NULL,
  "createdById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "submittedForReviewAt" timestamptz,
  "completedAt" timestamptz,
  "verifiedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "verifiedAt" timestamptz,
  "reviewNotes" text,
  "blockerReason" text,
  "cancelledReason" text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "activities_projectId_idx" ON "activities"("projectId");
CREATE INDEX IF NOT EXISTS "activities_milestoneId_idx" ON "activities"("milestoneId");
CREATE INDEX IF NOT EXISTS "activities_status_idx" ON "activities"("status");

CREATE TABLE IF NOT EXISTS "site_engineer_requests" (
  "id" text PRIMARY KEY,
  "requestNumber" text NOT NULL UNIQUE,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "requestedById" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "numberOfEngineers" integer NOT NULL DEFAULT 0,
  "requiredSkills" text,
  "reason" text NOT NULL,
  "status" text NOT NULL DEFAULT 'PENDING',
  "reviewedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewedAt" timestamptz,
  "reviewNotes" text,
  "assignedEngineerIds" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "site_engineer_requests_projectId_idx" ON "site_engineer_requests"("projectId");
CREATE INDEX IF NOT EXISTS "site_engineer_requests_requestedById_idx" ON "site_engineer_requests"("requestedById");
CREATE INDEX IF NOT EXISTS "site_engineer_requests_status_idx" ON "site_engineer_requests"("status");

CREATE TABLE IF NOT EXISTS "workforce_plan_items" (
  "id" text PRIMARY KEY,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "trade" text NOT NULL,
  "plannedWorkers" integer NOT NULL DEFAULT 0,
  "notes" text,
  "createdById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "workforce_plan_items_projectId_idx" ON "workforce_plan_items"("projectId");
CREATE INDEX IF NOT EXISTS "workforce_plan_items_trade_idx" ON "workforce_plan_items"("trade");

CREATE TABLE IF NOT EXISTS "workforce_registrations" (
  "id" text PRIMARY KEY,
  "registrationNumber" text NOT NULL UNIQUE,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "requestedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "fullName" text NOT NULL,
  "phone" text,
  "trade" text,
  "dailyRate" numeric(12,2),
  "notes" text,
  "status" text NOT NULL DEFAULT 'PENDING',
  "reviewedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewedAt" timestamptz,
  "reviewNotes" text,
  "employeeId" text REFERENCES "employees"("id") ON DELETE SET NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "workforce_registrations_projectId_idx" ON "workforce_registrations"("projectId");
CREATE INDEX IF NOT EXISTS "workforce_registrations_status_idx" ON "workforce_registrations"("status");

CREATE TABLE IF NOT EXISTS "equipment_plan_items" (
  "id" text PRIMARY KEY,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "category" text NOT NULL,
  "plannedQuantity" numeric(12,2) NOT NULL DEFAULT 0,
  "notes" text,
  "createdById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "equipment_plan_items_projectId_idx" ON "equipment_plan_items"("projectId");

CREATE TABLE IF NOT EXISTS "equipment_status_logs" (
  "id" text PRIMARY KEY,
  "equipmentId" text NOT NULL REFERENCES "equipment"("id") ON DELETE CASCADE,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "status" text,
  "condition" text,
  "hourMeter" numeric(12,2),
  "notes" text,
  "recordedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "equipment_status_logs_equipmentId_idx" ON "equipment_status_logs"("equipmentId");
CREATE INDEX IF NOT EXISTS "equipment_status_logs_projectId_idx" ON "equipment_status_logs"("projectId");

CREATE TABLE IF NOT EXISTS "activity_material_allocations" (
  "id" text PRIMARY KEY,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "activityId" text NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE,
  "materialId" text NOT NULL REFERENCES "materials"("id") ON DELETE CASCADE,
  "plannedQuantity" numeric(12,2) NOT NULL DEFAULT 0,
  "approvedAdditionalQuantity" numeric(12,2) NOT NULL DEFAULT 0,
  "createdById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("activityId", "materialId")
);

CREATE INDEX IF NOT EXISTS "activity_material_allocations_projectId_idx" ON "activity_material_allocations"("projectId");
CREATE INDEX IF NOT EXISTS "activity_material_allocations_materialId_idx" ON "activity_material_allocations"("materialId");

CREATE TABLE IF NOT EXISTS "resource_requests" (
  "id" text PRIMARY KEY,
  "requestNumber" text NOT NULL UNIQUE,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "activityId" text REFERENCES "activities"("id") ON DELETE SET NULL,
  "requestedById" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "reason" text,
  "status" text NOT NULL DEFAULT 'PENDING',
  "reviewedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewedAt" timestamptz,
  "reviewNotes" text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "resource_requests_projectId_idx" ON "resource_requests"("projectId");
CREATE INDEX IF NOT EXISTS "resource_requests_activityId_idx" ON "resource_requests"("activityId");
CREATE INDEX IF NOT EXISTS "resource_requests_status_idx" ON "resource_requests"("status");

CREATE TABLE IF NOT EXISTS "resource_request_items" (
  "id" text PRIMARY KEY,
  "resourceRequestId" text NOT NULL REFERENCES "resource_requests"("id") ON DELETE CASCADE,
  "type" text NOT NULL,
  "resourceId" text,
  "resourceName" text NOT NULL,
  "unit" text,
  "requestedQuantity" numeric(12,2) NOT NULL DEFAULT 0,
  "approvedQuantity" numeric(12,2) NOT NULL DEFAULT 0,
  "status" text NOT NULL DEFAULT 'PENDING',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "resource_request_items_resourceRequestId_idx" ON "resource_request_items"("resourceRequestId");
