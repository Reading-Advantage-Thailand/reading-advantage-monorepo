# Phase 1 baseline: subject skin packs

Track: `subject_skin_packs_20261215`.
Phase: Phase 1: Baseline, harness and the PM hand-off.
Base sha: `f6cf019d5bd169bded3e2fba6ce3d37392a5f71f`.
`phase_base_sha` and `role_base_sha` both equal this value. `git rev-parse HEAD` matched it before Task 1.1 started.

## Baseline files

The three files hold the flag-off page markup. The markup comes from the base pages with no pack data.

| File | Page | Scene place |
| --- | --- | --- |
| `baseline/home.html` | Student home (`app/[locale]/(student)/student/home/page.tsx`) | `guild-hall` |
| `baseline/lesson.html` | Lesson page with base step 3 open (`app/[locale]/(student)/student/lesson/[id]/page.tsx`) | `clearing` |
| `baseline/games.html` | Games catalogue (`app/[locale]/(student)/student/games/(catalog)/page.tsx`) | `arena` |

Each file holds a `cq-` class. `home.html`, `lesson.html` and `games.html` hold `cq-backdrop`.
The lesson file holds `aria-valuenow="3"` and fourteen rail segments (2 done, 1 current, 11 todo).

The harness is `apps/primary-advantage/__tests__/subject-skins/render-pages.tsx`.
The comparison test is `apps/primary-advantage/__tests__/subject-skins/baseline-pages.test.tsx`.
The harness resolves the track folder from `measure/tracks/<id>`, else `measure/archive/<id>` (A9), so no test holds a literal track path.
The normaliser strips only request ids, dates and React `useId` values.
The normaliser keeps every `/rpg/subjects/` URL and every class that starts with `subject-` (A7).
The A7 control test passes a `/rpg/subjects/math/tally-hall-portrait-day.webp` URL and the classes `subject-sign` and `subject-work-surface` to the normaliser, and both survive.

## Shared manifest size

Commands from the repository root: `wc -l apps/primary-advantage/public/rpg/skin.json`, `wc -c apps/primary-advantage/public/rpg/skin.json`, and `python3` reading `len(data["files"])`.

Manifest lines: 2960
Manifest bytes: 66898
Manifest entries: 244

The manifest version is 1.2.0.

## Manifest consumers

- The manifest has no runtime loader. `grep -rn "skin.json" apps/primary-advantage --include='*.ts' --include='*.tsx' --include='*.js' --include='*.mjs' --include='*.json'` prints no match in app code. The only app sibling mention is `docs/runbooks/forge-sync-receiving.md:41`, which names the Forge sync copy target.
- `apps/primary-advantage/lib/rpg/places.ts` holds the runtime art paths. Line 33 `backdropFiles(place)` returns `/rpg/backdrops/${place}-p.webp` (1080x1920) and `/rpg/backdrops/${place}-d.webp` (1920x1080). Lines 5 and 33 hold the `/rpg/backdrops` paths; the `ART`, `bossArt` and `bossStrip` values hold the kit paths.

## Test commands

Run every command through `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.

- Record: `RECORD_BASELINE=1 pnpm --dir apps/primary-advantage exec vitest run subject-skins/baseline-pages`. Exit code 0. It wrote the three baseline files.
- Compare: `pnpm --dir apps/primary-advantage exec vitest run subject-skins/baseline-pages`. Exit code 0. Result: 1 file passed, 6 tests passed.
- Full suite: `pnpm --dir apps/primary-advantage test`. Exit code 0. Result: 408 files passed, 2976 tests passed.
- Failing test names of the full suite: none (0 failed).

## Viewport sizes

The spec records the capture widths of 375 px and 1280 px (D-8, AC-11, test-strategy section 6).
The baseline files are DOM snapshots. The student lesson rail is the phone layout below 1280 px and the sidebar layout from 1280 px.
The Scene backdrop source switches at `(min-width: 900px)`.

## Gap-closing proof

Gap: the flag-off baseline did not exist before Task 1.1. The new comparison test passes at once.

Breakage proof:
- One byte change: `python3` replaced `arena-p.webp` with `arena-q.webp` in the working-tree `baseline/games.html` (exit 0). The compare command exited 1 and failed `games baseline holds the games catalogue markup` on the `expect(html).toBe(baseline)` assertion. `python3` restored `arena-q.webp` to `arena-p.webp` (exit 0). The compare command then exited 0.
- A7 normaliser control: the test `A7 control: the normaliser keeps a /rpg/subjects/ URL and a subject- class` feeds a `/rpg/subjects/math/tally-hall-portrait-day.webp` URL and the `subject-sign` and `subject-work-surface` classes to `normaliseHtml`. All three survive. The test passed (exit 0).
