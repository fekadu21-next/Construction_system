import pg from "pg";
import { env } from "./env.js";

const { Pool } = pg;

const pool = new Pool({
  connectionString: env.DATABASE_URL,

  ssl: {
    rejectUnauthorized: false,
  },

  max: 10,
  idleTimeoutMillis: 20000,
  connectionTimeoutMillis: 60000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

// Report unexpected connection errors.
pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error.message);
});

async function ensureSupervisorTables(client) {
  try {
    const check = await client.query(`
      SELECT
        EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'labor_payment_items') AS has_labor_payment_items,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'project_expenses' AND column_name = 'employerContributions') AS has_employer_contrib
    `);
    if (check.rows?.[0]?.has_labor_payment_items && check.rows?.[0]?.has_employer_contrib) {
      console.log("Supervisor and site operations tables verified successfully.");
      return;
    }

    await client.query(`
      DO $$ BEGIN
        CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'UNDER_REVIEW', 'COMPLETED', 'BLOCKED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        ALTER TYPE "TaskStatus" ADD VALUE IF NOT EXISTS 'UNDER_REVIEW';
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "RequestUrgency" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'EMERGENCY');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "MaterialRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PROCESSING', 'FULFILLED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        ALTER TYPE "MaterialRequestStatus" ADD VALUE IF NOT EXISTS 'PROCESSING';
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "MilestoneStatus" AS ENUM ('UPCOMING', 'IN_PROGRESS', 'BEHIND_SCHEDULE', 'COMPLETED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "ReportReviewStatus" AS ENUM ('PENDING_REVIEW', 'REVIEWED', 'FLAGGED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      CREATE TABLE IF NOT EXISTS "milestones" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "milestoneName" TEXT NOT NULL,
        "description" TEXT,
        "dueDate" TIMESTAMP(3) NOT NULL,
        "status" "MilestoneStatus" NOT NULL DEFAULT 'UPCOMING',
        "progressPercent" INTEGER NOT NULL DEFAULT 0,
        "assignedEngineerId" TEXT REFERENCES "users"("id"),
        "createdById" TEXT,
        "actualCompletionDate" TIMESTAMP(3),
        "reportedById" TEXT REFERENCES "users"("id"),
        "reportedAt" TIMESTAMP(3),
        "reportNotes" TEXT,
        "verificationStatus" TEXT NOT NULL DEFAULT 'NONE',
        "verifiedById" TEXT REFERENCES "users"("id"),
        "verifiedAt" TIMESTAMP(3),
        "verificationNotes" TEXT,
        "rejectionReason" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "milestones_projectId_idx" ON "milestones"("projectId");
      CREATE INDEX IF NOT EXISTS "milestones_dueDate_idx" ON "milestones"("dueDate");
      CREATE INDEX IF NOT EXISTS "milestones_status_idx" ON "milestones"("status");

      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "actualCompletionDate" TIMESTAMP(3);
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "reportedById" TEXT REFERENCES "users"("id");
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "reportedAt" TIMESTAMP(3);
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "reportNotes" TEXT;
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "verificationStatus" TEXT NOT NULL DEFAULT 'NONE';
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "verifiedById" TEXT REFERENCES "users"("id");
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "verificationNotes" TEXT;
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
      ALTER TABLE "milestones" ADD COLUMN IF NOT EXISTS "completionCriteria" TEXT;

      CREATE TABLE IF NOT EXISTS "progress_reports" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "siteEngineerId" TEXT NOT NULL REFERENCES "users"("id"),
        "reportTitle" TEXT NOT NULL,
        "workCompleted" TEXT NOT NULL,
        "reportedProgress" TEXT NOT NULL,
        "issuesOrDelays" TEXT,
        "weatherConditions" TEXT,
        "laborCount" INTEGER,
        "equipmentActive" TEXT,
        "photosAttached" INTEGER NOT NULL DEFAULT 0,
        "reviewStatus" "ReportReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
        "reviewedById" TEXT REFERENCES "users"("id"),
        "reviewedAt" TIMESTAMP(3),
        "reviewerNotes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "progress_reports_projectId_idx" ON "progress_reports"("projectId");
      CREATE INDEX IF NOT EXISTS "progress_reports_siteEngineerId_idx" ON "progress_reports"("siteEngineerId");
      CREATE INDEX IF NOT EXISTS "progress_reports_reviewStatus_idx" ON "progress_reports"("reviewStatus");

      CREATE TABLE IF NOT EXISTS "tasks" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "milestoneId" TEXT REFERENCES "milestones"("id") ON DELETE SET NULL,
        "assignedToId" TEXT REFERENCES "users"("id"),
        "taskName" TEXT NOT NULL,
        "description" TEXT,
        "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
        "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
        "progressPercent" INTEGER NOT NULL DEFAULT 0,
        "startDate" TIMESTAMP(3),
        "dueDate" TIMESTAMP(3),
        "completedAt" TIMESTAMP(3),
        "completionNotes" TEXT,
        "issues" TEXT,
        "createdById" TEXT,
        "parentTaskId" TEXT REFERENCES "tasks"("id") ON DELETE CASCADE,
        "wbsCode" TEXT,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "actualStartDate" TIMESTAMP(3),
        "actualEndDate" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "tasks_projectId_idx" ON "tasks"("projectId");
      CREATE INDEX IF NOT EXISTS "tasks_milestoneId_idx" ON "tasks"("milestoneId");
      CREATE INDEX IF NOT EXISTS "tasks_assignedToId_idx" ON "tasks"("assignedToId");
      CREATE INDEX IF NOT EXISTS "tasks_status_idx" ON "tasks"("status");

      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "milestoneId" TEXT REFERENCES "milestones"("id") ON DELETE SET NULL;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "assignedToId" TEXT REFERENCES "users"("id");
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "parentTaskId" TEXT REFERENCES "tasks"("id") ON DELETE CASCADE;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "wbsCode" TEXT;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "actualStartDate" TIMESTAMP(3);
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "actualEndDate" TIMESTAMP(3);
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "instructions" TEXT;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "estimatedDuration" INTEGER;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "submittedForReviewAt" TIMESTAMP(3);
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "reviewedById" TEXT REFERENCES "users"("id");
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3);
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "reviewDecision" TEXT;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "reviewNotes" TEXT;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "attachments" JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "reassignmentHistory" JSONB DEFAULT '[]'::jsonb;

      CREATE TABLE IF NOT EXISTS "task_dependencies" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "predecessorId" TEXT NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
        "successorId" TEXT NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
        "dependencyType" TEXT NOT NULL DEFAULT 'FS',
        "lagDays" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE("predecessorId", "successorId")
      );
      CREATE INDEX IF NOT EXISTS "task_dependencies_predecessorId_idx" ON "task_dependencies"("predecessorId");
      CREATE INDEX IF NOT EXISTS "task_dependencies_successorId_idx" ON "task_dependencies"("successorId");

      CREATE TABLE IF NOT EXISTS "task_progress_updates" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "taskId" TEXT NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
        "submittedById" TEXT NOT NULL REFERENCES "users"("id"),
        "progressPercent" INTEGER NOT NULL,
        "previousPercent" INTEGER NOT NULL DEFAULT 0,
        "status" TEXT NOT NULL,
        "notes" TEXT,
        "delayReason" TEXT,
        "issues" TEXT,
        "photosAttached" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "task_progress_updates_taskId_idx" ON "task_progress_updates"("taskId");
      CREATE INDEX IF NOT EXISTS "task_progress_updates_submittedById_idx" ON "task_progress_updates"("submittedById");
      CREATE INDEX IF NOT EXISTS "task_progress_updates_createdAt_idx" ON "task_progress_updates"("createdAt");

      CREATE TABLE IF NOT EXISTS "material_categories" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "name" TEXT NOT NULL UNIQUE,
        "description" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS "materials" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "code" TEXT NOT NULL UNIQUE,
        "name" TEXT NOT NULL,
        "unit" TEXT NOT NULL,
        "reorderLevel" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        "currentStock" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        "description" TEXT,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "categoryId" TEXT REFERENCES "material_categories"("id") ON DELETE SET NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "materials_categoryId_idx" ON "materials"("categoryId");

      CREATE TABLE IF NOT EXISTS "material_requests" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "requestNumber" TEXT NOT NULL UNIQUE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "requestedById" TEXT NOT NULL REFERENCES "users"("id"),
        "requestedMaterials" TEXT NOT NULL,
        "totalEstimatedCost" DECIMAL(15, 2),
        "urgency" "RequestUrgency" NOT NULL DEFAULT 'NORMAL',
        "status" "MaterialRequestStatus" NOT NULL DEFAULT 'PENDING',
        "justification" TEXT,
        "deliveryLocation" TEXT,
        "reviewedById" TEXT REFERENCES "users"("id"),
        "reviewedAt" TIMESTAMP(3),
        "reviewNotes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "material_requests_projectId_idx" ON "material_requests"("projectId");
      CREATE INDEX IF NOT EXISTS "material_requests_requestedById_idx" ON "material_requests"("requestedById");
      CREATE INDEX IF NOT EXISTS "material_requests_status_idx" ON "material_requests"("status");

      ALTER TABLE "material_requests" ADD COLUMN IF NOT EXISTS "reviewedById" TEXT REFERENCES "users"("id");
      ALTER TABLE "material_requests" ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3);
      ALTER TABLE "material_requests" ADD COLUMN IF NOT EXISTS "reviewNotes" TEXT;
      ALTER TABLE "material_requests" ADD COLUMN IF NOT EXISTS "requiredDate" TIMESTAMP(3);
      ALTER TABLE "material_requests" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
      ALTER TABLE "material_requests" ADD COLUMN IF NOT EXISTS "attachments" JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE "material_requests" ADD COLUMN IF NOT EXISTS "approvalHistory" JSONB DEFAULT '[]'::jsonb;

      CREATE TABLE IF NOT EXISTS "material_request_items" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "materialRequestId" TEXT NOT NULL REFERENCES "material_requests"("id") ON DELETE CASCADE,
        "itemName" TEXT NOT NULL,
        "quantity" DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
        "unit" TEXT NOT NULL DEFAULT 'PCS',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "material_request_items_materialRequestId_idx" ON "material_request_items"("materialRequestId");

      CREATE TABLE IF NOT EXISTS "daily_site_activities" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "siteEngineerId" TEXT REFERENCES "users"("id"),
        "taskId" TEXT REFERENCES "tasks"("id") ON DELETE SET NULL,
        "activityDate" DATE NOT NULL,
        "activityDescription" TEXT NOT NULL,
        "workCompleted" TEXT NOT NULL,
        "laborCount" INTEGER NOT NULL DEFAULT 0,
        "materialsUsed" TEXT,
        "issues" TEXT,
        "weatherConditions" TEXT DEFAULT 'Clear',
        "safetyObservations" TEXT DEFAULT 'Normal operations, PPE observed',
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "daily_site_activities_projectId_idx" ON "daily_site_activities"("projectId");
      CREATE INDEX IF NOT EXISTS "daily_site_activities_activityDate_idx" ON "daily_site_activities"("activityDate");

      -- Ensure supervisorId column exists on projects
      ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "supervisorId" TEXT REFERENCES "users"("id") ON DELETE SET NULL;
      CREATE INDEX IF NOT EXISTS "projects_supervisorId_idx" ON "projects"("supervisorId");

      -- Clean up previous bulk auto-assignment if multiple projects were attached to a single supervisor
      -- so each supervisor strictly only retains their latest explicitly assigned site
      WITH dupes AS (
        SELECT "supervisorId", COUNT(*) as cnt
        FROM "projects"
        WHERE "supervisorId" IS NOT NULL
        GROUP BY "supervisorId"
        HAVING COUNT(*) > 1
      )
      UPDATE "projects" p
      SET "supervisorId" = NULL
      FROM dupes d
      WHERE p."supervisorId" = d."supervisorId"
        AND p.id NOT IN (
          SELECT p2.id FROM "projects" p2
          WHERE p2."supervisorId" = d."supervisorId"
          ORDER BY p2."updatedAt" DESC
          LIMIT 1
        );

      -- Ensure supervisors are removed from daily site attendance worker rosters
      UPDATE "employees"
      SET "assignedProjectId" = NULL
      WHERE "trade" IN ('SUPERVISOR', 'SUPERVISER');

      -- Expand wage and salary precision to prevent numeric field overflow
      ALTER TABLE "employees" 
        ALTER COLUMN "dailyRate" TYPE DECIMAL(15, 2),
        ALTER COLUMN "monthlySalary" TYPE DECIMAL(15, 2);

      CREATE INDEX IF NOT EXISTS "daily_site_activities_taskId_idx" ON "daily_site_activities"("taskId");
      CREATE INDEX IF NOT EXISTS "daily_site_activities_siteEngineerId_idx" ON "daily_site_activities"("siteEngineerId");

      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "taskId" TEXT REFERENCES "tasks"("id") ON DELETE SET NULL;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "siteEngineerId" TEXT REFERENCES "users"("id");
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "scheduleActivityId" TEXT REFERENCES "tasks"("id") ON DELETE SET NULL;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "progressAchieved" INTEGER DEFAULT 0;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "equipmentUsed" TEXT;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "photos" JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "documents" JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "delayReason" TEXT;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'SUBMITTED';
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "reviewedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL;
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3);
      ALTER TABLE "daily_site_activities" ADD COLUMN IF NOT EXISTS "reviewerNotes" TEXT;
      CREATE INDEX IF NOT EXISTS "daily_site_activities_scheduleActivityId_idx" ON "daily_site_activities"("scheduleActivityId");
      CREATE INDEX IF NOT EXISTS "daily_site_activities_status_idx" ON "daily_site_activities"("status");
      ALTER TABLE "task_progress_updates" ADD COLUMN IF NOT EXISTS "attachments" JSONB DEFAULT '[]'::jsonb;

      ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "siteEngineerId" TEXT REFERENCES "users"("id");
      CREATE INDEX IF NOT EXISTS "projects_siteEngineerId_idx" ON "projects"("siteEngineerId");

      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "vendor" TEXT;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "invoiceNumber" TEXT;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'PENDING';
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "currency" TEXT DEFAULT 'ETB';
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "approvalStatus" TEXT DEFAULT 'PENDING';
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "approvedById" TEXT;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3);
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT DEFAULT 'UNPAID';
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "expenseType" TEXT DEFAULT 'DIRECT';
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "attendanceSheetDate" DATE;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "invoiceId" TEXT;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT DEFAULT 'BANK_TRANSFER';
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "referenceNumber" TEXT;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "payee" TEXT;

      CREATE TABLE IF NOT EXISTS "material_deliveries" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "deliveryNumber" TEXT NOT NULL UNIQUE,
        "materialId" TEXT NOT NULL REFERENCES "materials"("id") ON DELETE CASCADE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "supplierId" TEXT REFERENCES "suppliers"("id") ON DELETE SET NULL,
        "supplierName" TEXT NOT NULL,
        "materialName" TEXT NOT NULL,
        "unit" TEXT NOT NULL,
        "orderedQuantity" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        "receivedQuantity" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        "expectedDeliveryDate" TIMESTAMP(3) NOT NULL,
        "actualDeliveryDate" TIMESTAMP(3),
        "deliveryStatus" TEXT NOT NULL DEFAULT 'PENDING',
        "carrier" TEXT,
        "trackingNumber" TEXT,
        "receivedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "receivedByName" TEXT,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "material_deliveries_projectId_idx" ON "material_deliveries"("projectId");
      CREATE INDEX IF NOT EXISTS "material_deliveries_materialId_idx" ON "material_deliveries"("materialId");
      CREATE INDEX IF NOT EXISTS "material_deliveries_deliveryStatus_idx" ON "material_deliveries"("deliveryStatus");
      CREATE INDEX IF NOT EXISTS "material_deliveries_expectedDeliveryDate_idx" ON "material_deliveries"("expectedDeliveryDate");

      CREATE TABLE IF NOT EXISTS "material_consumptions" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "materialId" TEXT NOT NULL REFERENCES "materials"("id") ON DELETE CASCADE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "materialName" TEXT NOT NULL,
        "quantity" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        "unit" TEXT NOT NULL,
        "consumptionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "recordedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "recordedByName" TEXT,
        "activityId" TEXT REFERENCES "daily_site_activities"("id") ON DELETE SET NULL,
        "taskId" TEXT REFERENCES "tasks"("id") ON DELETE SET NULL,
        "taskName" TEXT,
        "purpose" TEXT,
        "isConfirmed" BOOLEAN NOT NULL DEFAULT true,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "material_consumptions_projectId_idx" ON "material_consumptions"("projectId");
      CREATE INDEX IF NOT EXISTS "material_consumptions_materialId_idx" ON "material_consumptions"("materialId");
      CREATE INDEX IF NOT EXISTS "material_consumptions_consumptionDate_idx" ON "material_consumptions"("consumptionDate");

      CREATE TABLE IF NOT EXISTS "material_stock_adjustments" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "materialId" TEXT NOT NULL REFERENCES "materials"("id") ON DELETE CASCADE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "quantity" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        "unit" TEXT NOT NULL,
        "reason" TEXT NOT NULL,
        "adjustedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "adjustedByName" TEXT,
        "adjustmentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "material_stock_adjustments_projectId_idx" ON "material_stock_adjustments"("projectId");
      CREATE INDEX IF NOT EXISTS "material_stock_adjustments_materialId_idx" ON "material_stock_adjustments"("materialId");

      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "spentAmount" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "contingencyReserve" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "materialsBudget" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "laborBudget" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "equipmentBudget" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "transportationBudget" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "overheadBudget" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "subcontractorBudget" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "project_budgets" ADD COLUMN IF NOT EXISTS "fiscalYear" INTEGER DEFAULT 2026;

      CREATE TABLE IF NOT EXISTS "budget_adjustment_requests" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "requestNumber" TEXT NOT NULL UNIQUE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "projectManagerId" TEXT NOT NULL REFERENCES "users"("id"),
        "currentBudget" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "requestedAmount" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "proposedBudget" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "reason" TEXT NOT NULL,
        "categoryAllocations" JSONB DEFAULT '{}'::jsonb,
        "supportingDocuments" JSONB DEFAULT '[]'::jsonb,
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "reviewedById" TEXT REFERENCES "users"("id"),
        "reviewedByName" TEXT,
        "reviewedAt" TIMESTAMP(3),
        "reviewComment" TEXT,
        "submissionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "budget_adjustment_requests_projectId_idx" ON "budget_adjustment_requests"("projectId");
      CREATE INDEX IF NOT EXISTS "budget_adjustment_requests_projectManagerId_idx" ON "budget_adjustment_requests"("projectManagerId");
      CREATE INDEX IF NOT EXISTS "budget_adjustment_requests_status_idx" ON "budget_adjustment_requests"("status");

      CREATE TABLE IF NOT EXISTS "budget_revisions" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "previousBudget" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "revisedBudget" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "changeAmount" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "reason" TEXT NOT NULL,
        "approvedById" TEXT REFERENCES "users"("id"),
        "approvedByName" TEXT,
        "adjustmentRequestId" TEXT REFERENCES "budget_adjustment_requests"("id") ON DELETE SET NULL,
        "revisionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
            CREATE INDEX IF NOT EXISTS "budget_revisions_projectId_idx" ON "budget_revisions"("projectId");
      CREATE INDEX IF NOT EXISTS "budget_revisions_revisionDate_idx" ON "budget_revisions"("revisionDate");

      -- User Employee & Profile enhancements
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "employeeId" TEXT;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "jobPosition" TEXT;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "department" TEXT;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address" TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS "users_employeeId_unique_idx" ON "users"("employeeId") WHERE "employeeId" IS NOT NULL;

      -- Project Staff Assignments (Multiple SEs, Primary PM, History)
      CREATE TABLE IF NOT EXISTS "project_staff_assignments" (
        "id" TEXT PRIMARY KEY,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "role" TEXT NOT NULL,
        "isPrimary" BOOLEAN NOT NULL DEFAULT true,
        "status" TEXT NOT NULL DEFAULT 'ACTIVE',
        "assignedAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        "unassignedAt" TIMESTAMP WITHOUT TIME ZONE,
        "assignedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "unassignedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "notes" TEXT,
        "createdAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS "project_staff_assignments_projectId_status_idx" ON "project_staff_assignments"("projectId", "status");
      CREATE INDEX IF NOT EXISTS "project_staff_assignments_userId_status_idx" ON "project_staff_assignments"("userId", "status");
      CREATE INDEX IF NOT EXISTS "project_staff_assignments_role_idx" ON "project_staff_assignments"("role");

      -- Staff Requests (PM requests additional SEs from GM)
      CREATE TABLE IF NOT EXISTS "staff_requests" (
        "id" TEXT PRIMARY KEY,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "requestedById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "roleRequested" TEXT NOT NULL DEFAULT 'SITE_ENGINEER',
        "numberOfEngineers" INTEGER NOT NULL DEFAULT 1,
        "reason" TEXT NOT NULL,
        "urgency" TEXT NOT NULL DEFAULT 'MEDIUM',
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "reviewedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "reviewNotes" TEXT,
        "createdAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS "staff_requests_projectId_idx" ON "staff_requests"("projectId");
      CREATE INDEX IF NOT EXISTS "staff_requests_status_idx" ON "staff_requests"("status");

      -- Equipment Management
      DO $$ BEGIN
        ALTER TYPE "EquipmentStatus" ADD VALUE IF NOT EXISTS 'ASSIGNED';
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        ALTER TYPE "EquipmentStatus" ADD VALUE IF NOT EXISTS 'UNDER_MAINTENANCE';
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        ALTER TYPE "EquipmentCondition" ADD VALUE IF NOT EXISTS 'DAMAGED';
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        ALTER TYPE "EquipmentCondition" ADD VALUE IF NOT EXISTS 'NEEDS_REPAIR';
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        ALTER TYPE "EquipmentCategory" ADD VALUE IF NOT EXISTS 'COMPACTING';
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        ALTER TYPE "EquipmentCategory" ADD VALUE IF NOT EXISTS 'OTHER';
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "assignedActivityId" TEXT;
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "assignedActivityName" TEXT;
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "operatorName" TEXT;
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "hourlyRate" DECIMAL(10, 2);
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "operatingHours" DECIMAL(10, 2) DEFAULT 0.00;
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "rentalCostTotal" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "operatingCostTotal" DECIMAL(15, 2) DEFAULT 0.00;
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "arrivalDate" TIMESTAMP(3);
      ALTER TABLE "equipment" ADD COLUMN IF NOT EXISTS "initialCondition" TEXT;

      -- Equipment workflow extensions (plan, request receipt, assignment batches, usage costs)
      ALTER TABLE "equipment_plan_items"
        ADD COLUMN IF NOT EXISTS "ownership" TEXT NOT NULL DEFAULT 'COMPANY_OWNED',
        ADD COLUMN IF NOT EXISTS "duration" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "durationUnit" TEXT NOT NULL DEFAULT 'DAYS',
        ADD COLUMN IF NOT EXISTS "estimatedRate" DECIMAL(14, 2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "rateUnit" TEXT NOT NULL DEFAULT 'DAY';
      ALTER TABLE "equipment_requests"
        ADD COLUMN IF NOT EXISTS "approvedQuantity" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "deliveredQuantity" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "receivedQuantity" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "deliveryDate" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "rentalRate" DECIMAL(14, 2),
        ADD COLUMN IF NOT EXISTS "rentalRateUnit" TEXT DEFAULT 'DAY',
        ADD COLUMN IF NOT EXISTS "rentalStartDate" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "rentalEndDate" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "receiptReport" TEXT,
        ADD COLUMN IF NOT EXISTS "receiptPhotoUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "receiptCondition" TEXT,
        ADD COLUMN IF NOT EXISTS "discrepancyReport" TEXT,
        ADD COLUMN IF NOT EXISTS "receivedAt" TIMESTAMP(3);
      ALTER TABLE "equipment_allocations"
        ADD COLUMN IF NOT EXISTS "batchId" TEXT,
        ADD COLUMN IF NOT EXISTS "quantity" INTEGER NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS "returnedQuantity" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "returnDate" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "returnReport" TEXT,
        ADD COLUMN IF NOT EXISTS "returnedById" TEXT,
        ADD COLUMN IF NOT EXISTS "dispatchRef" TEXT,
        ADD COLUMN IF NOT EXISTS "gatePassRef" TEXT,
        ADD COLUMN IF NOT EXISTS "recipientName" TEXT;
      ALTER TABLE "equipment_usage_logs"
        ADD COLUMN IF NOT EXISTS "startTime" TEXT,
        ADD COLUMN IF NOT EXISTS "endTime" TEXT,
        ADD COLUMN IF NOT EXISTS "quantityUsed" DECIMAL(12, 2),
        ADD COLUMN IF NOT EXISTS "usageCost" DECIMAL(14, 2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "rateApplied" DECIMAL(14, 2),
        ADD COLUMN IF NOT EXISTS "rateUnitApplied" TEXT,
        ADD COLUMN IF NOT EXISTS "dailyActivityId" TEXT;
      CREATE INDEX IF NOT EXISTS "equipment_allocations_batchId_idx" ON "equipment_allocations"("batchId");
      CREATE INDEX IF NOT EXISTS "equipment_requests_projectId_status_idx" ON "equipment_requests"("projectId", "status");

      CREATE TABLE IF NOT EXISTS "equipment_requests" (
        "id" TEXT PRIMARY KEY,
        "requestNumber" TEXT NOT NULL UNIQUE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "requestedById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "equipmentType" TEXT NOT NULL,
        "equipmentName" TEXT NOT NULL,
        "quantity" INTEGER NOT NULL DEFAULT 1,
        "startDate" TIMESTAMP(3) NOT NULL,
        "endDate" TIMESTAMP(3) NOT NULL,
        "location" TEXT,
        "priority" TEXT NOT NULL DEFAULT 'NORMAL',
        "ownershipPreference" TEXT NOT NULL DEFAULT 'ANY',
        "justification" TEXT,
        "relatedActivityId" TEXT,
        "relatedActivityName" TEXT,
        "milestoneId" TEXT,
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "approvalDecision" TEXT,
        "allocatedEquipmentId" TEXT REFERENCES "equipment"("id") ON DELETE SET NULL,
        "reviewedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "reviewedAt" TIMESTAMP(3),
        "reviewNotes" TEXT,
        "approvalHistory" JSONB DEFAULT '[]',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "equipment_requests_projectId_idx" ON "equipment_requests"("projectId");
      CREATE INDEX IF NOT EXISTS "equipment_requests_requestedById_idx" ON "equipment_requests"("requestedById");
      CREATE INDEX IF NOT EXISTS "equipment_requests_status_idx" ON "equipment_requests"("status");

      CREATE TABLE IF NOT EXISTS "equipment_usage_logs" (
        "id" TEXT PRIMARY KEY,
        "equipmentId" TEXT NOT NULL REFERENCES "equipment"("id") ON DELETE CASCADE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "activityDate" DATE NOT NULL,
        "operatingHours" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        "fuelConsumedLiters" DECIMAL(10, 2),
        "activityId" TEXT,
        "activityName" TEXT,
        "operatorName" TEXT,
        "remarks" TEXT,
        "loggedById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "equipment_usage_logs_equipmentId_idx" ON "equipment_usage_logs"("equipmentId");
      CREATE INDEX IF NOT EXISTS "equipment_usage_logs_projectId_idx" ON "equipment_usage_logs"("projectId");
      CREATE INDEX IF NOT EXISTS "equipment_usage_logs_activityDate_idx" ON "equipment_usage_logs"("activityDate");

      CREATE TABLE IF NOT EXISTS "equipment_maintenances" (
        "id" TEXT PRIMARY KEY,
        "maintenanceNumber" TEXT NOT NULL UNIQUE,
        "equipmentId" TEXT NOT NULL REFERENCES "equipment"("id") ON DELETE CASCADE,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "reportDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "issueType" TEXT NOT NULL DEFAULT 'BREAKDOWN',
        "severity" TEXT NOT NULL DEFAULT 'MEDIUM',
        "description" TEXT NOT NULL,
        "breakdownCause" TEXT,
        "actionTaken" TEXT,
        "status" TEXT NOT NULL DEFAULT 'REPORTED',
        "downtimeHours" DECIMAL(10, 2) DEFAULT 0.00,
        "estimatedCost" DECIMAL(12, 2),
        "actualCost" DECIMAL(12, 2),
        "repairDate" TIMESTAMP(3),
        "repairedBy" TEXT,
        "reportedById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "equipment_maintenances_equipmentId_idx" ON "equipment_maintenances"("equipmentId");
      CREATE INDEX IF NOT EXISTS "equipment_maintenances_projectId_idx" ON "equipment_maintenances"("projectId");
      CREATE INDEX IF NOT EXISTS "equipment_maintenances_status_idx" ON "equipment_maintenances"("status");

      -- Construction Labor Cost & Worker Payment System tables
      CREATE TABLE IF NOT EXISTS "labor_payments" (
        "id" TEXT PRIMARY KEY,
        "paymentNumber" TEXT UNIQUE NOT NULL,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "workerType" TEXT NOT NULL,
        "periodType" TEXT NOT NULL,
        "periodLabel" TEXT NOT NULL,
        "periodStart" DATE,
        "periodEnd" DATE,
        "workerCount" INTEGER NOT NULL DEFAULT 1,
        "totalGross" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalPaye" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalEmployeePension" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalEmployerPension" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalOtherDeductions" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalDeductions" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalNet" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalPaid" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "remainingBalance" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "status" TEXT NOT NULL DEFAULT 'PAID',
        "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "paymentMethod" TEXT DEFAULT 'BANK_TRANSFER',
        "referenceNumber" TEXT,
        "expenseId" TEXT REFERENCES "project_expenses"("id") ON DELETE SET NULL,
        "createdById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "labor_payments_projectId_idx" ON "labor_payments"("projectId");
      CREATE INDEX IF NOT EXISTS "labor_payments_workerType_idx" ON "labor_payments"("workerType");
      CREATE INDEX IF NOT EXISTS "labor_payments_paymentDate_idx" ON "labor_payments"("paymentDate");
      CREATE INDEX IF NOT EXISTS "labor_payments_status_idx" ON "labor_payments"("status");

      CREATE TABLE IF NOT EXISTS "labor_payment_items" (
        "id" TEXT PRIMARY KEY,
        "laborPaymentId" TEXT NOT NULL REFERENCES "labor_payments"("id") ON DELETE CASCADE,
        "employeeId" TEXT NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "employeeCode" TEXT,
        "workerName" TEXT NOT NULL,
        "workerType" TEXT NOT NULL,
        "trade" TEXT,
        "projectId" TEXT NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "periodLabel" TEXT NOT NULL,
        "workingDays" DECIMAL(5, 1) DEFAULT 0.0,
        "workHours" DECIMAL(6, 1) DEFAULT 0.0,
        "rate" DECIMAL(12, 2) DEFAULT 0.00,
        "grossAmount" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "payeTax" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "employeePension" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "employerPension" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "otherDeductions" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "totalDeductions" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "netAmount" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "paidAmount" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "remainingBalance" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        "status" TEXT NOT NULL DEFAULT 'PAID',
        "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "paymentMethod" TEXT DEFAULT 'BANK_TRANSFER',
        "referenceNumber" TEXT,
        "expenseId" TEXT REFERENCES "project_expenses"("id") ON DELETE SET NULL,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "labor_payment_items_laborPaymentId_idx" ON "labor_payment_items"("laborPaymentId");
      CREATE INDEX IF NOT EXISTS "labor_payment_items_employeeId_idx" ON "labor_payment_items"("employeeId");
      CREATE INDEX IF NOT EXISTS "labor_payment_items_projectId_idx" ON "labor_payment_items"("projectId");

      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "sourceType" TEXT DEFAULT 'DIRECT';
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "sourceId" TEXT;
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "grossLaborCost" DECIMAL(15, 2);
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "netCashPaid" DECIMAL(15, 2);
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "employeeDeductions" DECIMAL(15, 2);
      ALTER TABLE "project_expenses" ADD COLUMN IF NOT EXISTS "employerContributions" DECIMAL(15, 2);
    `);
    console.log("Supervisor and site operations tables verified successfully.");
  } catch (err) {
    console.warn("Table auto-migration notice (handled):", err.message);
  }
}

// Test the database connection.
export async function connectDB() {
  let client;

  try {
    client = await pool.connect();

    const result = await client.query(`
      SELECT
        current_database() AS database_name,
        NOW() AS server_time
    `);

    console.log("Supabase PostgreSQL connected successfully!");
    console.log("Database:", result.rows[0].database_name);
    console.log("Database time:", result.rows[0].server_time);

    // Auto-verify supervisor & operations tables
    await ensureSupervisorTables(client);

    return result.rows[0];
  } catch (error) {
    console.error("Database connection failed:", error.message);
    throw error;
  } finally {
    client?.release();
  }
}

// Export the pool for use in API routes.
export default pool;
