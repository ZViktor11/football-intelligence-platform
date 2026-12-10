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


## Mobile squad eligibility (2026-12-04)
- Mobile MatchSquadEditor now requests `GET /player-management/eligible?matchId=<id>` instead of fetching the global `/players` directory. This uses team, season, match date, and membership validity to populate the squad picker.
- API squad creation independently validates the same membership; UI filtering is not the security boundary.
- Regression/UAT: create two teams in the same season, register a player to A for an earlier window and B for a later nonoverlapping window, and verify that each match picker lists that player only for the correct dated team.
- Verify that an unrelated season's team and inactive player never appear as eligible candidates.
- On a SCHEDULED or PRE_MATCH fixture, confirm starting/substitute selection and removal still work on Android/iOS. After kickoff, confirm squad edits are rejected.
- Verify a 401 signs out cleanly, that network/API errors show feedback, and that loading both the eligibility list and saved squad does not remove existing historical records.
- Automated mobile typecheck/lint via CI checks static correctness; no device-level UAT was performed by this change.

## CI evidence versus release
- Historical green run at commit `b45a2dc8`: https://github.com/ZViktor11/football-intelligence-platform/actions/runs/47316974656
- The mobile eligibility change is commit `f33121d`; verify the **latest** run before declaring the branch green.
- No authenticated production account, deployment logs, or live database state were accessed for this verification. The live UAT steps above remain pending until performed on the deployed version.


## Final verification snapshot (2026-12-04)
- Branch head `dac6e91691a432236e87d29a10ec0748e5b361d5` passed GitHub Actions run https://github.com/ZViktor11/football-intelligence-platform/actions/runs/47317273187
- The workflow covers Prisma migration against disposable PostgreSQL 16, API build/unit/E2E, web build/lint, and mobile TypeScript/lint/Android export.
- The mobile match-date roster change `f33121d306d10f2874500e2e7d7051d82b9c60e2` also passed https://github.com/ZViktor11/football-intelligence-platform/actions/runs/47317199435
- Production verification **not established**. The public Vercel URL could not be fetched in the available browsing environment; no authorized Vercel, Render, or production DB access was available. A passing GitHub Actions run does not prove deployment or production migration success.
- Production acceptance still requires deployment IDs/commit verification and authenticated/manual UAT for profile create/edit, season registration, transfer, permissions, match-squad selection, historical squad visibility, and mobile devices. Run destructive UAT only on a dedicated test tenant/database.

## 2026. december 10-i kézi UAT-eredmények

A fizikai Android-készüléken és telepített webes felületen ténylegesen végrehajtott, szerepkör-, mérkőzésesemény-, játékosigazolási, átigazolási és versenyhatár-ellenőrzések eredményeit a [2026-12-10-i UAT-jegyzőkönyv](2026-12-10-uat-jegyzokonyv.md) részletezi. Az ezen a lapon korábban szereplő „pending / not performed” bejegyzések korábbi időpontbeli állapotot rögzítenek, nem a december 10-i teszteredményeket.

A második sárga lap `🟨 → 🟥` megjelenítése nyitott, nem blokkoló fejlesztési javaslat. A dokumentált kézi tesztek nem egyenértékűek a teljes biztonsági audittal vagy az éles telepítés commitazonosságának igazolásával.
