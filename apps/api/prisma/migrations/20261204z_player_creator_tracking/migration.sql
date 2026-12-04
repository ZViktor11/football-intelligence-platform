-- Track a profile creator so competition admins may create an unattached
-- player and assign them later without exposing unrelated unattached profiles.
ALTER TABLE "Player" ADD COLUMN "createdByUserId" INTEGER;
