# Next.js 16.5.1 rollout brief

Track: `nextjs_16_5_20261203`. Tasks 1.5 and 1.7 wait on this decision. Facts come from `.github/workflows/cd-apps.yml`, `.github/workflows/cd-www-reading-advantage.yml`, `scripts/ci/apps.json`, `docs/runbooks/traffic-moves.md`, the cloudbuild files of the apps, and the plan of the 16.4.6 card (`measure/archive/nextjs_security_upgrade_20261127/plan.md`). Nothing here is deployed.

PM decision 2026-12-12 18:40: GO. This is not a Daniel gate. The orchestrator merges and pushes. The PM runs every traffic command.

## Decision needed

Merge the branch `deps/nextjs-16-5` into `master`. The push builds next 16.5.1 for 7 services:

| Service | App id | Mode | What the push does |
|---|---|---|---|
| `primary-advantage-app` | primary-advantage | gated | Revision with tag `pa-` and 8 characters of the build id. `--no-traffic`. |
| `storytime-app` | storytime | gated | Revision with tag `st-` and 8 characters. `--no-traffic`. |
| `accounting` | accounting | gated | Revision with tag `candidate`. `--no-traffic` when the service exists (service existence: not verified). |
| `codecamp-advantage` | codecamp-advantage | gated | Revision with tag `sso-candidate`. `--no-traffic`. |
| `marketing` | marketing | gated | Revision with tag `c` and 8 characters. `--no-traffic`. |
| `accounts` | accounts | gated | Revision with tag `ac-` and 8 characters. `--no-traffic`. |
| `www-reading-advantage` | www-reading-advantage | direct | New revision. No `--no-traffic` flag. **It can serve production traffic after the push.** |

Three more app ids are affected but have no CI deploy (mode excluded in `scripts/ci/apps.json`): `reading-advantage`, `sales-advantage`, `workbooks`. `science-advantage` and `advantage-games` are not in the CD table. A read-only run of `scripts/ci/affected-apps.mjs` (base: merge base `14d810601`, head: branch tip `f7af314b0`) listed these ids: accounting, accounts, codecamp-advantage, marketing, primary-advantage, reading-advantage, sales-advantage, storytime, workbooks, www-reading-advantage. The real push compares against the master tip at merge time. Treat the list as a close estimate.

The owner must know one point: the `www-reading-advantage` deploy is direct. The merge itself moves www production traffic to the new revision. The six gated apps keep their old traffic.

## What changed

- next 16.4.6 to 16.5.1. The branch changes 11 app `package.json` files, `packages/api/package.json`, `pnpm-workspace.yaml` (override of next) and `pnpm-lock.yaml`. That is 14 files.
- 4 test files move the live next guard pin to 16.5.1.
- Branch tip: `f7af314b0`. The branch is pushed. It is not merged.
- Tests (plan task 1.3): 13 apps pass check-types, lint and build. Tests pass except one known `www-reading-advantage` test (`primary-page-images` drift guard, 1 of 1631). That test also fails on master.
- The root guard suite fails the same 16 of 121 tests as master.
- Review A: round 1 failed (A-1, fixed in `f7af314b0`). Round 2 passed.

## Benefit measured

Cold production build of `apps/reading-advantage`, two runs each, same method (`measure/tracks/nextjs_16_5_20261203/measure-16.5.1.md`):

| Value | 16.4.6 mean | 16.5.1 mean |
|---|---|---|
| Wall time | 69.7 s | 27.4 s |
| Peak memory (tree sum) | 6416 MiB | 5308 MiB |
| CPU time | 174.5 s | 148.9 s |

The wall time of the baseline run 1 was slow because other jobs shared the CPUs. Against the baseline run 2 (no load), the wall time is 29.7 percent lower.

## Risk and rollback

- Rollback of the code: `git revert` of the merge commit on `master`. That push starts the same CD builds again. For www, the revert deploys the old code directly.
- Old revisions: Cloud Run keeps them. Retention in this project: not verified.
- The gated apps get no traffic until the PM moves it. The rollback of a traffic move is a traffic move back to the previous revision (`docs/runbooks/traffic-moves.md`).
- Each app is independent. An app that fails or was already broken is recorded and skipped. The other apps go on (16.4.6 rule, PM 2026-11-30).
- Tag rule: promotion commands use `--update-tags`. Never use `--set-tags`. It replaces all tags.
- No schema file changed in the branch. A database migration is not part of this change (the 14 files hold no `.sql`, drizzle or schema file).

## Steps in order

1. The owner or the PM merges `deps/nextjs-16-5` into `master`.
2. CD builds. `cd-apps` makes the no-traffic revisions of the 6 gated apps. `cd-www-reading-advantage` builds and deploys www.
3. The team reviews each gated revision at its tag URL.
4. The PM moves traffic app by app. The PM runs every production traffic command. The order of the 16.4.6 rollout was: www first, `primary-advantage` last.
5. www is direct. The deploy in step 2 already serves the new revision. The `ensure-traffic.sh` step checks that traffic goes to the latest revision. Review www after the push, or before the merge on a branch deploy (task 1.5).

## Not done

- No deploy ran.
- No traffic moved.
- No merge happened. The branch is not on `master`.
- No `gcloud` command ran for this brief.

## Does a docs-only push build anything

No. A push that changes only `docs/**` or `measure/**` matches no path filter of `cd-apps.yml` (`apps/**`, `packages/**`, `services/**`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `turbo.json`, `.pnpmfile.cjs`, `.dockerignore`) and none of `cd-www-reading-advantage.yml` (`apps/www-reading-advantage/**`, `packages/**`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `turbo.json`).
