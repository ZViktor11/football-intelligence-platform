-- Track the administrator who created an unattached player profile so
-- competition admins can see and register their own new profiles.
ALTER TABLE "Player" ADD COLUMN "createdByUserId" INTEGER;
