# Runtime check of Phase 3 (Task 3.8)

Track ID: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14. Build: `apps/reading-advantage/.next/bundle-phase3` (Task 3.6). Script: `apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs`, commit `f647656c8`. Code tree of the runs: `1e90cfd1f` plus the script.

## Result

The script exited 0 on run 2. All five cases passed. Run 1 failed on case R1 because of a defect of the script. Run 2 followed the fix. No product defect was found.

## Steps

Every command ran through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. The database URLs were `postgresql://postgres:pw@localhost:5544/postgres`. `MIGRATION_CEILING_TAG` was unset.

| Step | Command (short form) | Result |
|---|---|---|
| 1 | `docker run --rm --name ra-lazy-demo-db -e POSTGRES_PASSWORD=pw -p 5544:5432 docker.io/library/postgres:16` | Ran in the foreground inside a background heavy-run job. See the deviations. |
| 2 | `docker exec ra-lazy-demo-db pg_isready -U postgres` | `accepting connections` |
| 3 | `DATABASE_URL` and `DIRECT_DATABASE_URL` set to the container, `MIGRATION_CEILING_TAG` unset | Done in the shell of steps 4 to 9. |
| 4 | `pnpm --filter reading-advantage db:migrate` | exit 0 |
| 5 | `SEED_SIZE=small pnpm --filter reading-advantage db:seed` | exit 0 |
| 6 | `pnpm --filter reading-advantage db:seed:demo` | exit 0 |
| 7 | The `INSERT` of five saved words of `test-strategy.md` section 11, through `docker exec -i ra-lazy-demo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1` | `INSERT 0 5` |
| 8 | The article and user ids | The script reads them from the database (`SELECT ... ORDER BY title, id LIMIT 1` and `WHERE username = 'demo-student-a1'`). Article `01ae76b3-d5b2-4368-82db-0cdd623cd025`, user `c8cd584a-183d-46d4-a788-f6b6fc770a17`. |
| 9 | `NEXT_DIST_DIR=.next/bundle-phase3 PORT=3111 pnpm exec next start -p 3111` | Port 3111. Started and stopped by the runner of step 10. |
| 10 | `node scripts/lazy-bundles-runtime-check.mjs --base http://localhost:3111 --dist .next/bundle-phase3` | Two runs. See below. |

Steps 9 and 10 ran in ONE heavy-run job (a bash runner in the scratchpad): the runner started `next start` in its own process group, waited for the port, ran the script, and stopped the server in an exit trap.

## Runs

### Run 1 (exit 1)

```
FAIL R1 phase 2: boundary text is shown; phase 4: boundary text is shown
PASS R2 4 of 4 games: ready element visible, game-loading 0, marker chunk received, browser POST 0 each
PASS R3 K=3: aborts 4, boundary shown, browser POST 0, setup POST 1, GET 3 after failure, GET 3 and heading visible after reload
PASS R4 aborts 6, browser POST 1, setup POST 0, GET 1 before Start, GET 1 and rows 1 after failure, GET 1 and phase 1 heading after reload
PASS R5 game wizardZombie: aborts 2, boundary shown, browser POST 0, setup POST 1, GET 10
RESULT: 1 of 5 cases failed
```

Cause: a script defect. The boundary check used `getByText("Something went wrong")`, which matches by substring and ignoring case. Phases 2 and 4 show a toast "Something went wrong." (with a period) after their own data fetch fails in this throwaway environment (the server log shows a missing GCS `service-account.json` file). The toast is not the boundary. The headings of both phases were visible, so the lazy load had worked.

Fix (script only): the boundary is now a level 2 heading with the exact text `Something went wrong` (the `h2` of `phase-load-boundary.tsx`). No product file changed.

### Run 2 (exit 0, final)

```
lazy-bundles runtime check: base http://localhost:3111, dist .next/bundle-phase3, article 01ae76b3-d5b2-4368-82db-0cdd623cd025, user c8cd584a-183d-46d4-a788-f6b6fc770a17
PASS R1 14 of 14 phases: heading visible, phase-skeleton 0, marker chunk received, browser POST 0 each
PASS R2 4 of 4 games: ready element visible, game-loading 0, marker chunk received, browser POST 0 each
PASS R3 K=3: aborts 4, boundary shown, browser POST 0, setup POST 1, GET 3 after failure, GET 3 and heading visible after reload
PASS R4 aborts 6, browser POST 1, setup POST 0, GET 1 before Start, GET 1 and rows 1 after failure, GET 1 and phase 1 heading after reload
PASS R5 game wizardZombie: aborts 2, boundary shown, browser POST 0, setup POST 1, GET 10
RESULT: 5 of 5 cases passed
script-exit=0
```

## What each case proved

- R1: for each phase 1 to 14, a new browser context opened the lesson at that saved phase. The exact English title showed as a level 1 heading inside `lesson-phase-area`. `phase-skeleton` count was 0. The boundary heading was absent. A received chunk body held `PHASE_MARKERS[phaseN]`. The context sent no lesson `POST` (14 setup `POST` requests came from the script).
- R2: for each of the four games, a new context opened phase 10 and clicked the card heading (level 3). The ready element of that game showed. `game-loading` count was 0. The boundary was absent. A received chunk body held the marker of that game. No lesson `POST` came from the browser (one setup `POST`).
- R3: isolation check passed for K=3 (the first phase from 3 to 14 whose marker chunk is apart from the chunk of phase 2). The route aborted the chunk of phase 3 (4 aborts) and the prefetch logged `Failed to prefetch lesson phase`. The phase area showed the boundary and the button `Reload lesson`, and not the heading of phase 3. Browser `POST` count 0. `GET` returned 3. After `unroute` and a click on the button, `GET` returned 3 and the heading of phase 3 showed.
- R4: isolation check passed for phase 2 against phase 1. The lesson had no row (`GET` 1, rows 0, setup `POST` 0). Phase 1 showed and the route aborted the lookahead chunk of phase 2. Start sent exactly one `POST` (the controller inserted the row). The boundary showed and the heading of phase 1 did not (6 aborts). After the failure `GET` was 1 and rows were 1. After `unroute` and the reload, `GET` was 1 and the heading of phase 1 showed. Browser `POST` count stayed 1.
- R5: isolation check passed for the game `wizardZombie` against phase 10. Phase 10 loaded, the click on the card made the game chunk request, and the route aborted it (2 aborts). The boundary showed inside the phase area. Browser `POST` count 0. `GET` returned 10.

## Cleanup (done)

The server stopped in the exit trap of each run. `docker stop ra-lazy-demo-db` stopped the container (`--rm` removed it). `docker ps -a` shows no `ra-lazy` container. Ports 3111 and 5544 are free. No `next start` process runs. No build folder was deleted.

## Deviations from the strategy text

- The script reads the database through `pg` (a dependency of the app) with `--db-url` or `DATABASE_URL`. It does not use `--psql` and `docker exec`. The five-word `INSERT` of step 7 stays a `psql` step.
- The container used the password `pw` and the database `postgres` (the task brief), not the values of the strategy text.
- `heavy-run.sh` stops a command that is a server alone (exit 2). So steps 9 and 10 ran in one job. A detached container (`docker run -d`) died when its heavy-run call ended. So the container ran in the foreground inside a background heavy-run job.

## Limits (what the script cannot show)

- The look of the loading states under a throttled network stays with the manual verification of Phase 4 (R-2).
- A failed chunk is simulated with a route abort. It is not a real network failure or a real stale deployment.
- R3 tests one phase (K=3). R5 tests one game (`wizardZombie`), the first one that passes the isolation check. A game or phase with a different failure path is not covered.
- The cases check headings and ready elements. They do not check that the content of a phase is correct.
- Phases 2 and 4 showed their own data-fetch toast in this environment (no GCS credential file). The cause was read from the server log and the code. It was not tested on the baseline build, so the check does not prove that the toast also shows on the baseline.
- The game ready elements ran in headless Chromium. A game that needs a GPU feature that headless Chromium lacks would fail the case. None failed.
