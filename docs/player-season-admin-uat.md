# Player memberships and administration – UAT checklist

## Roles
- SYSTEM_ADMIN: manages competitions, seasons, teams, user roles and all matches.
- COMPETITION_ADMIN: delegates MATCH_ADMIN assignments and manages players for its own competitions only.
- MATCH_ADMIN: edits only assigned matches.
- Viewer: cannot edit administrative data.

## Player data
- Player profile is independent of team; player IDs and historical match events remain stable.
- PlayerTeamMembership links a player to a team and the team's season, with optional inclusive validity dates.
- Transfer: close the earlier team's registration, then register for the new team with a later start date.
- Same-season memberships with overlapping dates are rejected.
- At match-squad creation time, membership is validated against match team, season, and date.
- Legacy Player.teamId is retained during migration for older clients.
- Existing direct player-team assignments and squad history are backfilled.

## Manual acceptance checks
1. Sign in as SYSTEM_ADMIN. Verify System administration is visible.
2. Sign in as COMPETITION_ADMIN. Verify System administration is absent, but Player management and Competition administration are visible.
3. Create a player profile without selecting a team. Confirm it appears in the creator's directory.
4. Register the player with one team and season; verify the registration appears.
5. Attempt a second overlapping team registration in that season. Expect rejection.
6. Close the first membership, create a later membership for another team, then check historical match records.
7. For a match dated within a membership period, verify the player can be selected in the squad. Outside the period, they must not be selectable.
8. Sign in as MATCH_ADMIN. The match admin list should only show assigned matches. A direct unassigned admin URL should show Access denied.
9. Verify a COMPETITION_ADMIN cannot register a player in a team from another competition.
10. Verify the public match pages still display historical squad entries and events after the transfer.

## Release verification
Check the full GitHub Actions run (API migrations, unit tests, database E2E, web build/lint, mobile build/lint) on the final commit, then check Render and Vercel deployments before live UAT.
