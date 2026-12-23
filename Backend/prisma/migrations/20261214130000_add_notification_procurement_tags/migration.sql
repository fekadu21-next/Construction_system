-- Additive: procurement routing tags on notifications.
-- projectId/location = project + site filters (Reports/Notifications),
-- ownership = RENTED vs COMPANY_OWNED equipment separation,
-- checkpoint = Settings toggle key gating visibility/SSE/email per user.
-- All nullable: legacy rows keep working and appear under "All projects/sites".

ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "projectId" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "location" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "ownership" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "checkpoint" TEXT;

CREATE INDEX IF NOT EXISTS "notifications_projectId_idx" ON "notifications"("projectId");
CREATE INDEX IF NOT EXISTS "notifications_ownership_idx" ON "notifications"("ownership");
CREATE INDEX IF NOT EXISTS "notifications_checkpoint_idx" ON "notifications"("checkpoint");
