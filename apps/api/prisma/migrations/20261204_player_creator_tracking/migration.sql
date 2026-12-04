-- Retain creator ownership for newly registered independent players.
ALTER TABLE "Player" ADD COLUMN "createdByUserId" INTEGER;
