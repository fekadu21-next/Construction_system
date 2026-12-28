-- Daily work logs support drafts
ALTER TYPE "WorkLogStatus" ADD VALUE IF NOT EXISTS 'DRAFT';

-- Weekly / monthly report workflow statuses
ALTER TYPE "ReportReviewStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "ReportReviewStatus" ADD VALUE IF NOT EXISTS 'SUBMITTED';
ALTER TYPE "ReportReviewStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "ReportReviewStatus" ADD VALUE IF NOT EXISTS 'RETURNED';

-- Daily work log draft/submission fields
ALTER TABLE "activity_work_logs" ADD COLUMN IF NOT EXISTS "nextDayPlan" TEXT;
ALTER TABLE "activity_work_logs" ALTER COLUMN "submittedAt" DROP DEFAULT;
ALTER TABLE "activity_work_logs" ALTER COLUMN "submittedAt" DROP NOT NULL;

-- Progress report fields
ALTER TABLE "progress_reports" ADD COLUMN IF NOT EXISTS "attachmentUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "progress_reports" ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "progress_reports_siteEngineerId_projectId_reportType_periodStart_idx"
  ON "progress_reports"("siteEngineerId", "projectId", "reportType", "periodStart");

-- Complete review / correction history for daily, weekly and monthly reports
CREATE TABLE IF NOT EXISTS "report_review_history" (
  "id" TEXT NOT NULL,
  "reportType" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "notes" TEXT,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "report_review_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "report_review_history_reportType_reportId_idx"
  ON "report_review_history"("reportType", "reportId");

CREATE INDEX IF NOT EXISTS "report_review_history_actorId_idx"
  ON "report_review_history"("actorId");

DO $$ BEGIN
  ALTER TABLE "report_review_history"
    ADD CONSTRAINT "report_review_history_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
