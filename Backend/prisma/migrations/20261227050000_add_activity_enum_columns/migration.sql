DO $$ BEGIN
  CREATE TYPE "ActivityStatus" AS ENUM ('DRAFT', 'PENDING_ACCEPTANCE', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED_FOR_REVIEW', 'COMPLETED', 'BLOCKED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ActivityPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "AssigneeAcceptanceStatus" AS ENUM ('PENDING', 'ACCEPTED', 'CLARIFICATION_REQUESTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'activities' AND column_name = 'status' AND data_type = 'text') THEN
    ALTER TABLE "activities" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "activities" ALTER COLUMN "status" TYPE "ActivityStatus" USING "status"::text::"ActivityStatus";
    ALTER TABLE "activities" ALTER COLUMN "status" SET DEFAULT 'PENDING_ACCEPTANCE';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'activities' AND column_name = 'priority' AND data_type = 'text') THEN
    ALTER TABLE "activities" ALTER COLUMN "priority" DROP DEFAULT;
    ALTER TABLE "activities" ALTER COLUMN "priority" TYPE "ActivityPriority" USING "priority"::text::"ActivityPriority";
    ALTER TABLE "activities" ALTER COLUMN "priority" SET DEFAULT 'MEDIUM';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'activity_assignees' AND column_name = 'acceptanceStatus' AND data_type = 'text') THEN
    ALTER TABLE "activity_assignees" ALTER COLUMN "acceptanceStatus" DROP DEFAULT;
    ALTER TABLE "activity_assignees" ALTER COLUMN "acceptanceStatus" TYPE "AssigneeAcceptanceStatus" USING "acceptanceStatus"::text::"AssigneeAcceptanceStatus";
    ALTER TABLE "activity_assignees" ALTER COLUMN "acceptanceStatus" SET DEFAULT 'PENDING';
  END IF;
END $$;
