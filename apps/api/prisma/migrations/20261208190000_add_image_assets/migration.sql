-- Images are stored persistently in PostgreSQL (not the ephemeral Render filesystem).
-- One optional badge per Team and one optional portrait per Player.
CREATE TABLE "ImageAsset" (
  "id" SERIAL NOT NULL,
  "teamId" INTEGER,
  "playerId" INTEGER,
  "mimeType" TEXT NOT NULL,
  "bytes" BYTEA NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ImageAsset_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ImageAsset_target_check" CHECK (
    ("teamId" IS NOT NULL AND "playerId" IS NULL)
    OR ("teamId" IS NULL AND "playerId" IS NOT NULL)
  )
);
CREATE UNIQUE INDEX "ImageAsset_teamId_key" ON "ImageAsset"("teamId");
CREATE UNIQUE INDEX "ImageAsset_playerId_key" ON "ImageAsset"("playerId");
ALTER TABLE "ImageAsset" ADD CONSTRAINT "ImageAsset_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ImageAsset" ADD CONSTRAINT "ImageAsset_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
