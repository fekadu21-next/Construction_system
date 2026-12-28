-- Extend equipment plan, request, allocation and usage tables for the
-- redesigned Manage Equipment workflows. Additive only.

-- 1. Equipment plan: ownership, duration, estimated rate/rate unit.
ALTER TABLE "equipment_plan_items"
  ADD COLUMN IF NOT EXISTS "ownership" text NOT NULL DEFAULT 'COMPANY_OWNED',
  ADD COLUMN IF NOT EXISTS "duration" numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "durationUnit" text NOT NULL DEFAULT 'DAYS',
  ADD COLUMN IF NOT EXISTS "estimatedRate" numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "rateUnit" text NOT NULL DEFAULT 'DAY';

-- 2. Equipment requests: approval/delivery/receipt workflow fields.
ALTER TABLE "equipment_requests"
  ADD COLUMN IF NOT EXISTS "approvedQuantity" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "deliveredQuantity" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "receivedQuantity" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "deliveryDate" timestamp(3),
  ADD COLUMN IF NOT EXISTS "rentalRate" numeric(14,2),
  ADD COLUMN IF NOT EXISTS "rentalRateUnit" text DEFAULT 'DAY',
  ADD COLUMN IF NOT EXISTS "rentalStartDate" timestamp(3),
  ADD COLUMN IF NOT EXISTS "rentalEndDate" timestamp(3),
  ADD COLUMN IF NOT EXISTS "receiptReport" text,
  ADD COLUMN IF NOT EXISTS "receiptPhotoUrl" text,
  ADD COLUMN IF NOT EXISTS "receiptCondition" text,
  ADD COLUMN IF NOT EXISTS "discrepancyReport" text,
  ADD COLUMN IF NOT EXISTS "receivedAt" timestamp(3);

CREATE INDEX IF NOT EXISTS "equipment_requests_projectId_status_idx" ON "equipment_requests"("projectId", "status");

-- 3. Equipment allocations: batch/quantity/return tracking.
ALTER TABLE "equipment_allocations"
  ADD COLUMN IF NOT EXISTS "batchId" text,
  ADD COLUMN IF NOT EXISTS "quantity" integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "returnedQuantity" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "returnDate" timestamp(3),
  ADD COLUMN IF NOT EXISTS "returnReport" text,
  ADD COLUMN IF NOT EXISTS "returnedById" text,
  ADD COLUMN IF NOT EXISTS "dispatchRef" text,
  ADD COLUMN IF NOT EXISTS "gatePassRef" text,
  ADD COLUMN IF NOT EXISTS "recipientName" text;

CREATE INDEX IF NOT EXISTS "equipment_allocations_batchId_idx" ON "equipment_allocations"("batchId");

-- 4. Equipment usage logs: time window, quantity and cost tracking.
ALTER TABLE "equipment_usage_logs"
  ADD COLUMN IF NOT EXISTS "startTime" text,
  ADD COLUMN IF NOT EXISTS "endTime" text,
  ADD COLUMN IF NOT EXISTS "quantityUsed" numeric(12,2),
  ADD COLUMN IF NOT EXISTS "usageCost" numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "rateApplied" numeric(14,2),
  ADD COLUMN IF NOT EXISTS "rateUnitApplied" text,
  ADD COLUMN IF NOT EXISTS "dailyActivityId" text;

CREATE INDEX IF NOT EXISTS "equipment_usage_logs_projectId_activityDate_idx" ON "equipment_usage_logs"("projectId", "activityDate");
