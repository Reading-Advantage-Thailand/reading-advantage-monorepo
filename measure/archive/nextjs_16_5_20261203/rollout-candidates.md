# Next.js 16.5.1 rollout: candidates and smoke record

Track `nextjs_16_5_20261203`, task 1.5. Written 2026-12-12 (UTC 12:07). PM decision 2026-12-12 18:40: GO, not a Daniel gate.

## Merge

| Item | Value |
|---|---|
| Merge commit | `01761d91e66e818f40852df1b62291c909ae6fb0` (parents: master `5b9e544c7`, branch tip `f7af314b0`) |
| Push time | 2026-12-12 11:36:59 UTC = 18:36:59 ICT |
| Diff against master | 18 files: 14 files of the branch (11 app `package.json`, `packages/api/package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`) and 4 test files. Nothing else. |
| Conflicts | None. |
| Quick gate (merge worktree, heavy-run) | `pnpm install --frozen-lockfile` passed. `pnpm --filter www-reading-advantage exec tsc --noEmit` exit 0. |
| CD runs | `cd-www-reading-advantage` run `48969555937`: success. `cd-apps` run `48969555933`: success for accounting, codecamp-advantage, marketing, storytime, primary-advantage, accounts. |

## Migration check

Question: did a migration file change since the live revisions? Answer: **no**.

- Oldest live gated revision: `storytime-app-00051-sam`, created 2026-11-30T09:22:41Z. The other live gated revisions were created 2026-11-30 09:26 to 09:30Z. The www live revision before the merge was `www-reading-advantage-00284-jgn` (2026-12-12T08:11:00Z).
- Command: `git log origin/master --since=2026-11-30T09:22:41Z --name-status --format='%h %cI %s' -- '**/*.sql' 'packages/db/drizzle/**'`. Output: empty. No `.sql` file and no file under `packages/db/drizzle/` changed.
- The newest migrations are `0075_xp_game_rankings_created_at.sql` (added 2026-11-27) and `0076_xp_ledger_activity_type_key.sql` (added 2026-11-27). Both predate every live gated revision. (The 16.4.6 analysis named 0074 as the newest. 0075 and 0076 were added later but still before 2026-11-30.)
- Files under `packages/db/**` that changed since then, apart from tests: `packages/db/src/directory/schema/*` and `classification.ts` (a new directory schema with its own `packages/db/directory/drizzle.config.ts`; it holds no migration file), `packages/db/src/legacy-reading-transform/*` and `scripts/*` (tools), `src/sentinels.ts`, `src/review-role-rewrite.ts`, config files. The main schema folder `packages/db/src/schema/` did not change.
- The merge itself adds no migration: `git diff --stat origin/master...origin/deps/nextjs-16-5` lists 18 files (14 plus 4 tests), none a migration or schema file.
- A plain `update-traffic` is safe on this evidence, as in the 16.4.6 card. The `cloudbuild-traffic.yaml` files of the runbook (`docs/runbooks/traffic-moves.md`) run database steps first. The PM decides whether to use them. Not verified: the deployed schema of each database.

Note for the PM: the gated live revisions date from 2026-11-30. Each candidate holds every master change since then, not only next 16.5.1. Commits since 2026-11-30T09:30Z that touch each app folder: primary-advantage 11, storytime 6, accounting 4, codecamp-advantage 3, marketing 3, accounts 3, www-reading-advantage 24. Commits that touch `packages/`: 135.

## www (direct)

| Item | Value |
|---|---|
| Run | `cd-www-reading-advantage` `48969555937`, success |
| New revision | `www-reading-advantage-00285-nrm`, created 2026-12-12T11:54:20Z. It took 100 percent of traffic (`LATEST`) at about 11:54:45Z. |
| Previous revision | `www-reading-advantage-00284-jgn` (rollback target). Tags `www-rollback` = `00274-pp5` and `next1646` = `00277-gqj` are unchanged. |
| Host | `https://www.reading-advantage.com` (from `cloudbuild.yaml`: `NEXT_PUBLIC_APP_URL`) |

HTTP codes on production after the deploy (read twice, 12:06 UTC; same codes both times):

| Path | Code |
|---|---|
| `/` | 307 |
| `/en` | 200 |
| `/th` | 200 |
| `/en/blog` | 200 |
| `/th/blog` | 200 |
| `/en/services/managed-service` | 200 |
| `/en/products/science-advantage` | 200 |
| `/en/nonexistent-xyz` | 404 |

The tag URL `next1646` (16.4.6) gives the same codes for `/en`, `/th`, `/en/blog` and `/en/nonexistent-xyz`.

ERROR logs of the service (`severity>=ERROR`, project `www-reading-advantage`):

| Window | Count |
|---|---|
| 10 minutes before the new revision took traffic (11:44:45Z to 11:54:45Z) | 0 |
| 5 minutes after (read 11:59:52Z, window from 11:54:21Z) | 0 |
| 10 minutes after (read 12:05:55Z, window from 11:54:45Z) | 0 |

No new fault on www.

## Gated candidates (no traffic sent)

Smoke rule (as in 16.4.6): a 200 or a redirect is ok. Every non-ok path is compared with the live revision. `bad` counts non-ok candidate paths.

| Service | Live revision (100 percent) | Candidate revision | Tag | Tag URL | Smoke (candidate = live) | Pre-existing faults |
|---|---|---|---|---|---|---|
| `primary-advantage-app` (project `primary-advantage`) | `primary-advantage-app-00157-yit` | `primary-advantage-app-00171-jec` (11:50:14Z) | `pa-ede16c07` | https://pa-ede16c07---primary-advantage-app-kxpqzttnmq-as.a.run.app | `/` 307, `/en` 200. bad=0 | none |
| `storytime-app` (project `primary-advantage`) | `storytime-app-00051-sam` | `storytime-app-00057-gep` (11:44:30Z) | `st-9cd7bbb4` | https://st-9cd7bbb4---storytime-app-kxpqzttnmq-as.a.run.app | `/` 307, `/en/sign-in` 200. bad=0 | none |
| `accounting` (project `reading-advantage`) | `accounting-00025-giy` | `accounting-00032-leh` (11:50:18Z) | `candidate` | https://candidate---accounting-hxamzdhgwa-as.a.run.app | `/` 307, `/login` 200. bad=0 | none |
| `codecamp-advantage` (project `reading-advantage`) | `codecamp-advantage-00029-jir` | `codecamp-advantage-00041-tom` (11:48:52Z) | `sso-candidate` | https://sso-candidate---codecamp-advantage-hxamzdhgwa-as.a.run.app | `/en` 200, `/api/auth/session` 200, `/api/auth/mode` 200; `/` 500. bad=1 | `/` 500 `PUBLIC_ORIGIN_INVALID` on the live revision too (same as 16.4.6). Pre-existing. |
| `marketing` (project `reading-advantage`) | `marketing-00033-hip` | `marketing-00045-map` (11:52:39Z) | `cb86bc903` | https://cb86bc903---marketing-hxamzdhgwa-as.a.run.app | `/` 200, `/login` 200. bad=0 | none |
| `accounts` (project `reading-advantage`) | `accounts-00028-pit` | `accounts-00040-zuk` (11:48:19Z) | `ac-d712eba5` | https://ac-d712eba5---accounts-hxamzdhgwa-as.a.run.app | `/` 200, `/api/health` 200. bad=0 | none |

Live URLs used for the compare: tag URL of the live revision for primary, storytime, marketing and accounts; the service URL for accounting and codecamp (their live revisions carry no tag). Live codes equal candidate codes on every path.

Rule from 16.4.6: a candidate 500 that also appears on the live revision is pre-existing and skipped. The error text of both revisions is `Error: PUBLIC_ORIGIN_INVALID` (read in the codecamp ERROR logs). So codecamp-advantage stays on its live revision. The fix belongs to its own card, as in 16.4.6.

No traffic moved. No traffic command ran. The accounting service ran with `--no-traffic` (live stays `00025-giy` at 100 percent); the other candidates have `percent` unset.

## Commands for the PM (text only, not run)

Order as in 16.4.6: www (done by CD), marketing, codecamp-advantage (skip, pre-existing), accounting, storytime, accounts, primary-advantage last. Stop at the first failure. Use `--update-tags` only, never `--set-tags`. Each command tags the live revision as `rollback`, then sends 100 percent to the candidate tag. The combination of `--update-tags` with `--to-tags` in one command: not verified. If gcloud refuses it, run the two parts as two commands.

```bash
# 1 marketing
gcloud run services update-traffic marketing --project reading-advantage --region asia-southeast1 --update-tags=rollback=marketing-00033-hip --to-tags=cb86bc903=100

# 2 codecamp-advantage: SKIP (pre-existing 500 on / on the live revision). Candidate: codecamp-advantage-00041-tom, tag sso-candidate.

# 3 accounting
gcloud run services update-traffic accounting --project reading-advantage --region asia-southeast1 --update-tags=rollback=accounting-00025-giy --to-tags=candidate=100

# 4 storytime-app
gcloud run services update-traffic storytime-app --project primary-advantage --region asia-southeast1 --update-tags=rollback=storytime-app-00051-sam --to-tags=st-9cd7bbb4=100

# 5 accounts
gcloud run services update-traffic accounts --project reading-advantage --region asia-southeast1 --update-tags=rollback=accounts-00028-pit --to-tags=ac-d712eba5=100

# 6 primary-advantage-app (LAST)
gcloud run services update-traffic primary-advantage-app --project primary-advantage --region asia-southeast1 --update-tags=rollback=primary-advantage-app-00157-yit --to-tags=pa-ede16c07=100
```

After each move: read the codes of the live URL, read the ERROR logs for 10 minutes, then go on.

Rollback of a gated app: `gcloud run services update-traffic <service> --project <project> --region asia-southeast1 --to-tags=rollback=100`.

Rollback of www (direct; the PM decides): `gcloud run services update-traffic www-reading-advantage --project www-reading-advantage --region asia-southeast1 --to-revisions=www-reading-advantage-00284-jgn=100`. Another www push then needs `--to-latest` later. Code rollback: `git revert -m 1 01761d91e`.

## Not done

- No traffic command ran on any gated service.
- The sales-advantage, workbooks and reading-advantage apps are `excluded` in `scripts/ci/apps.json`. CD built nothing for them. Production stays on its old next version until their own rollout.
- science-advantage and advantage-games are not in the CD table.
- Not verified: the combined `--update-tags` and `--to-tags` call, and the deployed database schema of each service.
