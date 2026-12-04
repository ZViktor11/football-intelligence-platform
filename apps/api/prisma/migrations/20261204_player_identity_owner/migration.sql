-- Persist the administrator who created a standalone player profile.
-- This allows competition admins to find and edit profiles they created
-- before the player is registered with a team.
ALTER TABLE "Player" ADD COLUMN IF NOT EXISTS "createdByUserId" INTEGER;
CREATE INDEX IF NOT EXISTS "Player_createdByUserId_idx" ON "Player"("createdByUserId");
