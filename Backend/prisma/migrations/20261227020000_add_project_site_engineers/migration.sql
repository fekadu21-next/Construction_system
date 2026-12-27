CREATE TABLE IF NOT EXISTS "project_site_engineers" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "siteEngineerId" TEXT NOT NULL,
  "isLead" BOOLEAN NOT NULL DEFAULT false,
  "specialty" TEXT,
  "assignedById" TEXT,
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_site_engineers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "project_site_engineers_projectId_siteEngineerId_key" ON "project_site_engineers"("projectId", "siteEngineerId");
CREATE INDEX IF NOT EXISTS "project_site_engineers_projectId_idx" ON "project_site_engineers"("projectId");
CREATE INDEX IF NOT EXISTS "project_site_engineers_siteEngineerId_idx" ON "project_site_engineers"("siteEngineerId");
CREATE INDEX IF NOT EXISTS "project_site_engineers_isLead_idx" ON "project_site_engineers"("isLead");

ALTER TABLE "project_site_engineers" DROP CONSTRAINT IF EXISTS "project_site_engineers_projectId_fkey";
ALTER TABLE "project_site_engineers" ADD CONSTRAINT "project_site_engineers_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_site_engineers" DROP CONSTRAINT IF EXISTS "project_site_engineers_siteEngineerId_fkey";
ALTER TABLE "project_site_engineers" ADD CONSTRAINT "project_site_engineers_siteEngineerId_fkey" FOREIGN KEY ("siteEngineerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;