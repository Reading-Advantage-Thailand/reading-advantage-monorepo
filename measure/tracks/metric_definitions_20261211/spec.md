# Spec: Metric definitions and collector

Track: `metric_definitions_20261211`. Outcome: auth-dashboards. Track 4 of the one sign-in and dashboards plan.

Source: PM order 2026-12-10 23:35 (card 7). Plan: `/home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md` (track 4 row, sections 5 and 6).

Contract: `measure/archive/directory_contract_20261207/spec.md`. The rules are DSH-9 to DSH-13 in section 11. The track 4 paragraph near line 388 lists the cases. That spec also holds PRV-4.

## Goal

Each dashboard metric has one written definition and one source query. The collector numbers equal the Primary dashboard numbers for the same Bangkok day.

## Scope: the read side only

This track adds source queries and row computation for one Bangkok day. It computes rows for each school and program.

This track adds no write path, no table, no migration and no directory database. Track 3 owns the database. Track 5 owns the upsert and the day facts job.

## Inputs

- `packages/domain/src/primary-dashboards/activity.ts`: `activityEventsSql` and `bangkokDay`.
- `packages/domain/src/primary-dashboards/school-rules.ts`: `THIS_WEEK_DAYS`, `ALERT_ACTIVITY_WINDOW_DAYS`, `LOW_ACTIVITY_PERCENT`, `LICENSE_SOON_DAYS`.
- DSH-9 to DSH-13 and PRV-4 in `measure/archive/directory_contract_20261207/spec.md`.
- The track 4 paragraph in the same file. It lists the cases below.

## Rules and cases

- DSH-9: two windows. "This week" is the last seven Bangkok days, today included. The activity alert window is 30 days.
- DSH-10: attribution at event time. A day fact belongs to the school of the live `STUDENT` membership on `day`.
- DSH-11: corrections. A correction run recomputes a day in full. It refuses a day of a frozen term (PRV-4).
- DSH-12: zero versus absent. No event means no row. A row has `events` of 1 or more. A covered day has a coverage record.
- DSH-13: active percent. The denominator is the students with a live seat on the last day of the window. A class row counts only students with a live class link on that day.
- Case 1: the collector equals the Primary dashboard on a day with no transfer.
- Case 2: a transfer day.
- Case 3: a correction.
- Case 4: zero versus absent.
- Case 5: a missed day followed by a successful run. The missed day shows "no data". The next day shows its values.
- Case 6: the denominator, the school row and the class row.
- Case 7: the two windows.

## Deliverables

1. `metrics.md` in this folder. One row for each metric: name, definition, source query, window and rule ids.
2. `collectStudentDay` in `packages/domain/src/directory/`. It runs a read-only query. The database is injected. It returns the computed rows. The upsert comes with track 5.
3. One test for each rule DSH-9 to DSH-13 and for each case above.
4. A read-only production comparison for one Bangkok day on Primary. The evidence file holds counts only, no names. The collector counts equal the Primary dashboard counts.

`report_feed_day` is modeled as a computation of "which days a run covered". The input is a supplied run log. The table belongs to track 3.

## Hard limits

- Read-only on production.
- No migration.
- No sign-in change.
- No secret.
- No write to any production table.

## Acceptance criteria

- 1.2: `metrics.md` has one row for every metric in DSH-9 to DSH-13. Each row names a source query in this repository.
- 2.1: each rule and each case has a test. Every new test fails before the change.
- 2.2: `collectStudentDay` returns the computed rows from an injected database. No write call exists in the module.
- 3.1: the evidence file shows equal counts for the collector and the Primary dashboard on the same Bangkok day. The file holds no names.

## Risks

- `activity.ts` counts the current school and the student role. DSH-10 attributes by membership on the day. The two differ on a transfer day.
- The equality test uses a day with no transfer. On that day, current school and membership school agree. A separate test covers the transfer day against the DSH-10 rule, not against `activity.ts`.
- A correction changes an earlier day. The equality test covers the nightly recompute of yesterday only.
