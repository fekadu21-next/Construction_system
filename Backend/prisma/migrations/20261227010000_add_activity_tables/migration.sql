CREATE TABLE IF NOT EXISTS "activity_assignees" (
  "id" text PRIMARY KEY,
  "activityId" text NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE,
  "siteEngineerId" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "isLead" boolean NOT NULL DEFAULT false,
  "acceptanceStatus" text NOT NULL DEFAULT 'PENDING',
  "acceptedAt" timestamptz,
  "isActive" boolean NOT NULL DEFAULT true,
  "removedAt" timestamptz,
  "assignedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "clarificationRequest" text,
  "clarificationResponse" text,
  "clarificationRequestedAt" timestamptz,
  "clarificationRespondedAt" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("activityId", "siteEngineerId")
);

CREATE INDEX IF NOT EXISTS "activity_assignees_siteEngineerId_idx" ON "activity_assignees"("siteEngineerId");
CREATE INDEX IF NOT EXISTS "activity_assignees_acceptanceStatus_idx" ON "activity_assignees"("acceptanceStatus");

CREATE TABLE IF NOT EXISTS "activity_dependencies" (
  "id" text PRIMARY KEY,
  "activityId" text NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE,
  "dependsOnActivityId" text NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("activityId", "dependsOnActivityId")
);

CREATE INDEX IF NOT EXISTS "activity_dependencies_dependsOnActivityId_idx" ON "activity_dependencies"("dependsOnActivityId");

CREATE TABLE IF NOT EXISTS "activity_work_logs" (
  "id" text PRIMARY KEY,
  "activityId" text NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "siteEngineerId" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "workDate" date NOT NULL,
  "description" text NOT NULL,
  "quantityCompleted" numeric(12,3),
  "quantityUnit" text,
  "reportedPercent" integer,
  "workersCount" integer NOT NULL DEFAULT 0,
  "equipmentUsed" text,
  "problemsDelays" text,
  "photoUrls" text[] NOT NULL DEFAULT '{}',
  "status" text NOT NULL DEFAULT 'PENDING_REVIEW',
  "reviewNotes" text,
  "reviewedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewedAt" timestamptz,
  "submittedAt" timestamptz NOT NULL DEFAULT now(),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("activityId", "siteEngineerId", "workDate")
);

CREATE INDEX IF NOT EXISTS "activity_work_logs_projectId_idx" ON "activity_work_logs"("projectId");
CREATE INDEX IF NOT EXISTS "activity_work_logs_siteEngineerId_idx" ON "activity_work_logs"("siteEngineerId");
CREATE INDEX IF NOT EXISTS "activity_work_logs_status_idx" ON "activity_work_logs"("status");
CREATE INDEX IF NOT EXISTS "activity_work_logs_workDate_idx" ON "activity_work_logs"("workDate");

CREATE TABLE IF NOT EXISTS "activity_events" (
  "id" text PRIMARY KEY,
  "activityId" text NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE,
  "actorId" text REFERENCES "users"("id") ON DELETE SET NULL,
  "eventType" text NOT NULL,
  "message" text NOT NULL,
  "metadata" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "activity_events_activityId_idx" ON "activity_events"("activityId");
