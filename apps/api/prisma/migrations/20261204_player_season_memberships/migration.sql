-- Preserve existing team assignments while introducing independently managed,
-- season-scoped player memberships. Do not remove Player.teamId yet: older
-- clients can continue reading a legacy primary team during transition.
CREATE TABLE "PlayerTeamMembership" (
    "id" SERIAL NOT NULL,
    "playerId" INTEGER NOT NULL,
    "teamId" INTEGER NOT NULL,
    "seasonId" INTEGER NOT NULL,
    "startAt" TIMESTAMP(3),
    "endAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlayerTeamMembership_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlayerTeamMembership_playerId_seasonId_idx"
  ON "PlayerTeamMembership"("playerId", "seasonId");
CREATE INDEX "PlayerTeamMembership_teamId_seasonId_idx"
  ON "PlayerTeamMembership"("teamId", "seasonId");
ALTER TABLE "PlayerTeamMembership" ADD CONSTRAINT "PlayerTeamMembership_playerId_fkey"
  FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerTeamMembership" ADD CONSTRAINT "PlayerTeamMembership_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerTeamMembership" ADD CONSTRAINT "PlayerTeamMembership_seasonId_fkey"
  FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill the legacy roster. Keep the date unspecified for historical
-- memberships; a NULL start is an open beginning, and NULL end is active.
INSERT INTO "PlayerTeamMembership" ("playerId", "teamId", "seasonId", "startAt", "endAt", "updatedAt")
SELECT p."id", t."id", t."seasonId", NULL::timestamp, NULL::timestamp, CURRENT_TIMESTAMP
FROM "Player" p JOIN "Team" t ON t."id" = p."teamId";

-- Historical squad entries record team identity at the time of a match.
-- Add an ended membership for any otherwise unrepresented squad team/season.
INSERT INTO "PlayerTeamMembership" ("playerId", "teamId", "seasonId", "startAt", "endAt", "updatedAt")
SELECT DISTINCT sp."playerId", sp."teamId", m."seasonId", NULL::timestamp, m."date", CURRENT_TIMESTAMP
FROM "MatchSquadPlayer" sp
JOIN "Match" m ON m."id" = sp."matchId"
WHERE NOT EXISTS (
  SELECT 1 FROM "PlayerTeamMembership" existing
  WHERE existing."playerId" = sp."playerId"
    AND existing."teamId" = sp."teamId"
    AND existing."seasonId" = m."seasonId"
);
