---
name: football-match-event-validation
description: Guide safe, testable modifications to football match event handling (goals, cards, substitutions, chronology and score) in the Football Intelligence Platform.
---

# Football Match Event Validation

## Purpose and scope

Use this project-specific skill when reviewing, implementing, debugging or testing NestJS match-event changes. The objective is to protect **chronological consistency**, **player on-pitch eligibility**, **team ownership**, **score derivation**, **auditability** and **transaction safety**. This document guides development; it does not grant authorization or change the application's live permissions.

Do **not** use it to bypass the guards, overwrite production data or declare a test successful without evidence.

## Source of truth – inspect current code first

- `apps/api/src/match-events/match-events.service.ts`: create/update/delete, validation, audit and atomic write behavior.
- `apps/api/src/match-events/match-timeline.ts`: event chronology and the effect of dismissals.
- `apps/api/src/match-squads/match-squads.service.ts`: squad eligibility and starter limits.
- `apps/api/src/matches/matches.service.ts`: match status and timestamp transitions, derived statistics.
- `apps/api/src/auth/match-access.guard.ts`: per-match authorization checks.
- `apps/api/prisma/schema.prisma` (or actual Prisma schema path): source model and relations.
- Corresponding `*.spec.ts` and database E2E tests, including any newly created regression test.

File paths, DTO names and event types may change; verify the current branch before editing. The README documents local setup and test dependencies.

## Input checklist

1. Which event type is affected (goal / own goal / yellow / red / substitution)?
2. Is the operation create, update or delete? Does it modify a past event?
3. Which match, team, player(s), minute and authenticated user are involved?
4. Is the match in a status where the operation is authorized?
5. Does any later event depend on the player state changed here?
6. What result should be reflected in the scoreboard and audit history?

Never request or expose live database credentials, tokens or passwords in test output.

## Business invariants

### Authorization and status

- Verify an authenticated user and the applicable match-access scope using the API's actual guards.
- Validate match status before editing. The current service distinguishes LIVE/HALF_TIME and elevated rights for changes to FINISHED games; never infer that a visible UI button grants API access.
- Keep invalid status transitions out of the system, including repeated half-time or an early finish.

### Event data and player state

- Every event is attached to the appropriate match and participating team.
- A player-dependent event must refer to a permitted player at its event minute.
- A starter begins on the pitch; a substitute does not enter until a legal substitution.
- A substitution requires an outgoing player currently on the pitch and an eligible incoming player not currently on the pitch.
- Once substituted or dismissed, a player cannot participate in events that require on-pitch presence unless supported by explicit competition rules in the implementation.
- Direct red and the second yellow imply dismissal according to the current implementation; avoid duplicating a second-yellow red as a new independent event.
- An own goal is credited to the opposing side; it must not be assigned an assist. Normal goal/assist associations must follow the actual service's validations.

### Chronology and derived state

- Validate **the full effective event sequence**, not just the edited event. Earlier edits/deletions can invalidate later substitutions, cards or goals.
- Confirm deterministic ordering of same-minute events according to current implementation.
- Scores must be derived consistently from effective GOAL events, taking own goals into account. Do not edit scoreboard totals separately to conceal inconsistent data.
- Persist an audit trail where supported; check the actual audit metadata without logging secrets.

### Atomicity and concurrency

- Check current Prisma transaction boundaries. Match-event changes use serializable transactions and retry a limited number of transient serialization conflicts.
- Validation, write, revalidation, score update and associated audit changes must remain consistent under concurrent requests.
- A rejected event must leave no partial score or inconsistent later events. A repeatedly conflicting write should result in an explicit error (e.g. HTTP 409 as implemented).

## Workflow for any change

1. **Read** the target service, timeline helper, related DTO, guard and existing tests.
2. **State** the expected invariant and a reproducible failing case.
3. **Implement** the smallest coherent change; avoid changing unrelated permissions, routes or match-status rules.
4. **Add tests**: a successful case and at least one invalid or historical-causality case.
5. **Execute** unit tests and relevant integration tests on an isolated local/test database; follow `README.md`. **Never** aim a destructive E2E suite at Neon production.
6. **Verify** build, TypeScript and CI status on the *final commit*.
7. **Manually check** relevant web/mobile flow if the change affects the UI; document device/browser and environment.
8. **Record evidence** in `docs/uat-jegyzokonyv.md`: commit, scenario, expected versus actual result.
9. **Report** what passed, what was not run and any remaining risk.

## Core regression scenarios

| Scenario | Expected behavior |
| --- | --- |
| Valid on-pitch goal | Event accepted; score and timeline agree |
| Own goal | Opponent score increases; invalid assist rejected |
| Goal by already substituted-off player | Request rejected; state unchanged |
| Substitute enters legally, then scores | Valid only after entry minute/order |
| Swap an event earlier than a dependent substitution | Reject if later chronology becomes impossible |
| Second yellow dismissal | Player considered off pitch; later on-pitch event rejected |
| Wrong-team player or unrelated team | Rejected by validation |
| Event write with insufficient match permission | API rejects, regardless of UI state |
| Invalid status / late editing | Enforce status and admin exception rules |
| Two concurrent conflicting writes | Consistent state, retry or explicit conflict |
| Delete or correct a goal | Recalculate score from remaining valid events |
| Saved historical squad after player transfer | Preserve prior team/role in web; check mobile separately |

## Test execution

From `apps/api` after installing dependencies and configuring the **local** database:

```powershell
npm test -- --runInBand
npm run build
```

For database tests, follow the dedicated disposable PostgreSQL instructions in the root `README.md`. Check the exact available test script before invoking it. For web changes use build/lint, and for mobile changes use TypeScript/lint plus device-level checks as appropriate.

Never invent numeric test counts or call a CI run green until its exact commit and status have been checked.

## Acceptance output

Provide a concise report containing:
- What changed and where;
- Which invariants were reviewed;
- Tests executed, their results and links/logs;
- Any deployment/manual verification;
- Any **not executed** checks, known issues and future follow-up;
- Associated commit SHA.

## References

- `README.md`
- `docs/uat-jegyzokonyv.md`
- `docs/2026-11-20-projekt-atvizsgalas.md`
- `docs/ai-log.md`

**Maintainer note:** This is the project's own reusable skill specification, not a claim that an external agent executed it or that a third-party `SKILL.md` standard is automatically satisfied. Reconcile naming/frontmatter with any exact institutional or tooling requirements before final submission.
