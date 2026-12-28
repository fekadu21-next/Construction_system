CREATE TABLE IF NOT EXISTS "activity_clarifications" (
  "id" text PRIMARY KEY,
  "activityId" text NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE,
  "projectId" text NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "engineerId" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "topic" text NOT NULL,
  "question" text NOT NULL,
  "attachmentUrl" text,
  "status" text NOT NULL DEFAULT 'OPEN',
  "response" text,
  "respondedById" text REFERENCES "users"("id") ON DELETE SET NULL,
  "respondedAt" timestamptz,
  "resolvedAt" timestamptz,
  "reopenedAt" timestamptz,
  "history" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "activity_clarifications_activityId_idx" ON "activity_clarifications"("activityId");
CREATE INDEX IF NOT EXISTS "activity_clarifications_projectId_idx" ON "activity_clarifications"("projectId");
CREATE INDEX IF NOT EXISTS "activity_clarifications_engineerId_idx" ON "activity_clarifications"("engineerId");
CREATE INDEX IF NOT EXISTS "activity_clarifications_status_idx" ON "activity_clarifications"("status");
