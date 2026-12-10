# Accepted risks: directory contract and gates

Track: `directory_contract_20261207`. This file records the findings that the PM accepts as risks after the third failed spec review. It names the owner track and the condition for each risk.

## Review rounds

- Round 1 at `1f1ac1f` failed with 13 Blockers.
- Round 2 at `6dabbd9` failed with 10 Blockers and 12 Majors.
- Round 3 at `cf98a92` failed with 4 Blockers and 4 Majors. This was the last round.

Rule: after a third fail the owner accepts the remaining findings as risks or stops.

Confirmed by the PM 2026-12-10 23:35.

## The risks

The accepted sentence comes from the spec review text. The condition is a check that the owner track must pass first.

| Id | Severity | Accepted by the PM | Owner track | Condition before that owner implements | Review evidence |
|---|---|---|---|---|---|
| F5 | Blocker | The PM accepts incomplete map allocation after a write failure until recovery is specified. | Track 3 with track M, before sync or mirror use | A test forces a failure between the map row and the local row, and a named recovery step passes it. | spec.md:148, 103, 160, 342 |
| F10 | Blocker | The PM accepts that the mirror cannot yet prove complete source coverage. | Track M, before track 5 | A named count predicate and a test give the source coverage of a merged licence. | spec.md:396, 399; `mapping.ts:23-29` |
| F11 | Blocker | The PM accepts that local access after rollback can differ from the directory even for a person with one program. | Tracks 7 and 10, before their cutovers | An access test after a seat release and after a renewal gives the directory result. | spec.md:453, 454; `session.ts:43-60,112-151` |
| F12 | Blocker | The PM accepts a deletion that can stop at the local user row and an aggregate with no defined end of retention. | Tracks 3 to 6, before any deletion run | A step clears local `classrooms.created_by`, and the none aggregate has a term end date. | spec.md:420-424, 166, 408, 413; `packages/db/src/schema/classrooms.ts:18` |
| F14 | Major | The PM accepts inconsistent results for a linked person until then. | Track 2, before it implements the writer | One rule answers a cross-program claim, and a draft test holds it. | spec.md:324, 333; `two-school-set.json:312-313`; `red-tests.md:184` |
| F19 | Major | The PM accepts that the purge and deletion recovery cannot run under the stated grants until corrected. | Track 3 | A named read path or privileged operation passes a permission test. | spec.md:409, 432, 410, 414 |
| F20 | Major | The PM accepts that some inputs parse and then fail a database write. | Track 2 or track 3, before schema use or migration | A contract test refuses each inverted value and accepts a valid pair. | `entities.ts:69-80,123-157,181-192,321-329`; `memberships.ts:95-97`; `licences.ts:82-84,153-155`; `audit.ts:52-54`; `mapping.ts:70-76` |
| F23 | Major | The PM accepts stale completion records and four cases without the promised shared fixture scenarios. | Setup closeout, or tracks 2 and 3 | spec.md:547 and 758-763 state no completed work as open, and expected.json holds F-15 to F-18. | spec.md:547, 758-763, 549, 570-573, 505; `plan.md:12,16`; `red-tests.md:185` |
| R1 | fact | The live `max_connections`, the reserve and the tier are verified (50, 3, `db-g1-small`) on 2026-12-10. The connection gate stays FAIL, and track 3 stays blocked. What stays open: the role list of the new apps, the real max-instances of the uncapped services, the Tutor pool size and the pooler capacity. | The PM runs the read-only statements; track 3 reconciles | A revised count passes the gate before track 3 starts. | `connection-count.md:1,22-76,198-221,239-256` |
| R2 | fact | The full DNS export and the apex remediation stay the PM precondition for track 7. | The PM | The full export and the apex remediation are recorded before track 7 starts. | spec.md:536-539; `dns-records.md:123-139` |
| R3 | fact | Fixture scenarios F-15 to F-18 have no expected entries yet. | Track 2, with the draft tests | expected.json holds one expected entry for each of F-15 to F-18, and a test reads them. | spec.md:549, 570-573; `red-tests.md:185` |
