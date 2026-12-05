# P3 security and correctness review

Track: `reading_standard_base_20261126`. Phase: `Phase P3: Server-owned XP`. Task: `P3.4`.

Audited HEAD: `20b6a5f5d146fe3d9381c4534defecd68747350b`.
Phase base: `8711c047fc206bd66fdd117c0e5074185773e9b2`.
Green role base: `20b6a5f5d146fe3d9381c4534defecd68747350b`.
Final pass at 6671f2965 (review-a-6671f29, review-b-6671f29, adversarial-testing-6671f29).

## Verdicts

- Review A (`volcengine-agent-plan/glm-5.4#high`): PASS. No blocking finding remains.
- Review A result: `measure/runs/reading_standard_base_20261126/review-a-20b6a5f5d.json`.
- Review A log: `measure/runs/reading_standard_base_20261126/review-a-20b6a5f5d.log`.
- Review B (`claude-agent/sonnet#xhigh`): PASS. No blocking finding remains.
- Review B result: `measure/runs/reading_standard_base_20261126/review-b-20b6a5f5d.json`.
- Review B log: `measure/runs/reading_standard_base_20261126/review-b-20b6a5f5d.log`.
- PM cap rule (2026-11-28 09:35): one review pass after round 6. Non-wrong-output findings go to tech-debt.

High: 0
Critical: 0

## Findings

- A-N1 [Nit] — tech-debt: `isGameKeyUniqueViolation` reads the constraint name from error text. Read the driver `constraint` property first. Keep the text match as a fallback. Restore the transaction callback indentation.
- A-N2 [Nit] — tech-debt: the cross-route replay test does not assert zero `game_completions` rows or an unchanged `game_rankings` total after rollback.
- A-N3 [Nit] — tech-debt: a filtered history response can return `finalXp 0` and a negative `initialXp`. This is base behavior, not a P3 regression.
- A-F9 [Nit; carried] — tech-debt: `xp-client-contract.sh` still reports `client_reads_checked=0`.
- A-F10 [Nit; carried] — tech-debt: `xp-coverage.py` still maps controller paths rather than each retained mutation.
- A-F13 [Nit; carried] — tech-debt: the optional transaction parameter in `awardXpOnce` remains typed as `typeof db`.
- A-F19 [Nit; carried] — tech-debt: both history readers duplicate resolution logic and scan activities with `find` for each ledger row.
- A-F20 [Nit; carried] — tech-debt: no games-test baseline exists. The plan records that no comparison ran.
- A-F24 [Nit; carried] — tech-debt: the sum of both awards on one activity row is proven for the LAQ family only.
- A-F14 [Operational; carried] — tech-debt: the owner must remove isolated container `reading-review-a-p3-511891c` with `docker rm -f reading-review-a-p3-511891c`.
- B-F1 [Low] — tech-debt: the domain game-key check parses the constraint name from error messages. Test the Postgres `constraint_name` field in the cause chain first. Keep message text as a fallback.
- B-F2 [Low] — tech-debt: a parallel legacy request and APK request on one game key can return a fail-closed HTTP 500 on the legacy path. A retry returns the duplicate response.
- B-F3 [Low] — tech-debt: a duplicate legacy replay writes a `user_activity` row with unpaid `details.xpEarned`. Skip the activity insert when the award is a duplicate.
- B-F4 [Medium; carried RB6-F1] — tech-debt: `submitRating` awards XP for any `articleId` without an existence check or rate limit. Validate and rate-limit the target. Use `awardXpOnce` before production.
- B-F5 [Low; carried] — tech-debt: both history readers remain unpaginated and use `O(n x m)` raw-target lookup. `rateArticle` also keeps its raw `article_id` fallback.
