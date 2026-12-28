DO $$ BEGIN
  CREATE TYPE "WorkLogStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'RETURNED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'activity_work_logs' AND column_name = 'status') THEN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'activity_work_logs' AND column_name = 'status' AND data_type = 'text') THEN
      ALTER TABLE "activity_work_logs" ALTER COLUMN "status" DROP DEFAULT;
      ALTER TABLE "activity_work_logs" ALTER COLUMN "status" TYPE "WorkLogStatus" USING "status"::text::"WorkLogStatus";
      ALTER TABLE "activity_work_logs" ALTER COLUMN "status" SET DEFAULT 'PENDING_REVIEW';
    END IF;
  END IF;
END $$;