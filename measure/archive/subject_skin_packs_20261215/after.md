# Phase 4 gates: subject skin packs

Track: `subject_skin_packs_20261215`. Task 4.5. Base sha from `baseline.md`: `f6cf019d5bd169bded3e2fba6ce3d37392a5f71f`.

The implementation commits of Phase 4 are `ccff86ce8` (captures and crop notes), `9bfee1e77` (design authority additions) and the commit that lands this file. Task 4.1 landed earlier at `7a9bc0f0a` and its plan close at `0550677c7`.

## Green gate of the card

- (a) Production refusal, run through `heavy-run.sh`: `NODE_ENV=production pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` exited 1 with `Error: the capture seed refuses NODE_ENV=production`. Remote host refusal, run through `heavy-run.sh`: `DATABASE_URL=postgresql://postgres:postgres@db.example.com:5432/primary_advantage pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` exited 1 with `Error: the capture seed refuses the database host "db.example.com"; only a local host is allowed`. Both refusals happened before the script imported the database client.
- (b) `diff <(ls ~/Desktop/handoff/subject-themes/captures | sort) <(printf '%s\n' {math,zhongwen}-{home,lesson,games}-{375,1280}.png zhongwen-sentence-tone-375.png | sort)` exited 0 and printed nothing. `ls ~/Desktop/handoff/subject-themes/captures | wc -l` printed 13.
- (c) `measure/tracks/subject_skin_packs_20261215/captures.md` holds the labeled lines `Manifest result number: 9` and `Finished lessons shown: 6`.

## Closeout gate

Command exit codes:

| Command | Exit code | Result |
| --- | --- | --- |
| `bash measure/doctor.sh` | 1 | Known stale V2 analyzer pin (N-acc-3) in the architecture step; the three structural guard steps pass. Exact output below. |
| `bash measure/generate.sh` | 0 | `Generated measure/generated/architecture.json and measure/generated/routes.md` |
| `pnpm --dir packages/domain build` | 0 | `$ tsc` |
| `pnpm --dir packages/domain test` | 0 | 209 files passed, 4 skipped; 2696 tests passed, 19 skipped |
| `pnpm --dir apps/primary-advantage test` | 0 | 436 files passed; 3391 tests passed; failing test names: none |
| `pnpm --dir apps/primary-advantage check-types` | 0 | `$ NODE_OPTIONS=--max-old-space-size=6144 tsc --noEmit` |
| Track path list, forbidden path grep | 1 | No output from `printf '%s\n' "$P" \| grep -E 'Dockerfile\|cloudbuild\|^\.github/workflows/'` |
| Track path list, shared manifest count | 1 | `printf '%s\n' "$P" \| grep -c 'public/rpg/skin.json'` printed `0` |
| Docs additions check | 0 | `git diff --numstat f6cf019d5bd169bded3e2fba6ce3d37392a5f71f -- docs/primary-rpg-skin.md` printed `125	0` (additions only, 0 deleted lines) |

The full Primary suite at `9bfee1e77`, before this `after.md` file was written, exited 0 with 436 files and 3391 tests. `baseline.md` records the failing test names of the full suite as none (0 failed), so the suite shows no new failure. After this `after.md` file was added, the targeted scans that read the track markdown (`thai-slot-scan`, `skin-manifest`, `spec-table-cross-check`, `font-subset`) exited 0 with 5 files and 39 tests passed.

### Doctor output

```text
PASS: A12/A13 guard declarations and archive directories verified (6 guards)
PASS: measure anti-pattern catalog exists with A1-A15
PASS: all active track plans use only [ ], [~], [x], or [b] task markers (70 plans checked)
PASS: executed review tracks are not fully blocked by deferred:review-execution
$ pnpm --filter @reading-advantage/architecture-enforcement exec tsx src/architecture-check-cli.ts
Architecture check failed: V2 reconciliation manifest is invalid: Analyzer input snapshot hash does not match current bytes
undefined
/home/daniebo/Desktop/reading-advantage-monorepo/packages/architecture-enforcement:
[ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL] Command failed with exit code 2: tsx src/architecture-check-cli.ts
[ELIFECYCLE] Command failed with exit code 1.
ARCHITECTURE: step 4 exits 1; this is a tool failure, not a boundary verdict
DOCTOR: the architecture step did not produce a boundary verdict; the gate exits 1
```

The exit 1 is the known stale V2 analyzer pin (N-acc-3). No file under `packages/architecture-enforcement/` changed in this role. The orchestrator refreshes the pin once after the final code commit using a clean worktree.

### Path list

The path list runs with the base sha of `baseline.md`:

```sh
P=$(git log --format=%H --grep='track_id: subject_skin_packs_20261215' f6cf019d5bd169bded3e2fba6ce3d37392a5f71f..HEAD | git diff-tree --stdin --no-commit-id --name-only --no-renames -r)
printf '%s\n' "$P" | grep -E 'Dockerfile|cloudbuild|^\.github/workflows/'
```

The grep exits 1 with no output. `printf '%s\n' "$P" | grep -c 'public/rpg/skin.json'` prints `0` and exits 1. `git diff --stat f6cf019d5bd169bded3e2fba6ce3d37392a5f71f..HEAD -- apps/primary-advantage/public/rpg/skin.json` prints nothing. No deploy file changed in the commits of this track.

### Manifest sizes

Shared manifest `apps/primary-advantage/public/rpg/skin.json` (unchanged against `baseline.md`):

Manifest lines: 2960
Manifest bytes: 66898
Manifest entries: 244

The manifest version is 1.2.0. The pack manifests are `apps/primary-advantage/public/rpg/subjects/math/pack-manifest.json` at 7959 bytes with 38 file entries and `apps/primary-advantage/public/rpg/subjects/zhongwen/pack-manifest.json` at 8085 bytes with 38 file entries.

### Text and registry guards

- The A5 claim scan over `plan.md` and `after.md` (`rg -n` with the strategy pattern) exits 1 with no output.
- `measure/tracks.md` line 54 to 55 keeps the registry entry for this track; the description line says: `The packs sit behind the flag, off by default.` The registry was not edited in this role.
- The track folder stays at `measure/tracks/subject_skin_packs_20261215/`. No archive move happened. The tests read the track folder through `resolveTrackDir` in `__tests__/subject-skins/render-pages.tsx`, not a literal path. Phase 4 acceptance finding F1 (run 11756) showed that `__tests__/subject-skins/spec-table-cross-check.test.ts` held the literal track path and read `spec.md` with `fs.readFileSync`. The Green fix reads the spec through `resolveTrackDir(SUBJECT_SKIN_TRACK_ID)`. The catalog guard printed `PASS: A12/A13 guard declarations and archive directories verified (6 guards)`.
- The capture environment and all 13 image files live outside the repository in `~/Desktop/handoff/subject-themes/captures/`; the capture commits hold no image file. Thai text: none new. No dependency, no lockfile change, no shared manifest change, no ElvGames asset.
- The real-art compare before the capture run exited 0 with `rows compared: 99`; the scratchpad mismatch copy exited 1 naming `math/backdrops/carpenter-yard-landscape-day.webp`. The real art folder was not edited.

### Finding F1 fix

- `grep -rn "measure/tracks/subject_skin_packs" apps/primary-advantage/__tests__ apps/primary-advantage/lib` exits 1 and prints nothing.
- `pnpm --dir apps/primary-advantage exec vitest run spec-table-cross-check` exited 0 with 1 file and 7 tests passed.
- `pnpm --dir apps/primary-advantage exec eslint __tests__/subject-skins/spec-table-cross-check.test.ts` exited 0.
- Mutation proof: the Math family cell of base step 3 in the FR-2 step table read `Do` instead of `Learn`; the test exited 1 with `AssertionError: math step 3 holds the family of the spec: expected 'learn' to be 'do'`. The spec file was restored, and `git status --porcelain` over the track folder printed nothing.
- Archive proof: the active track folder was moved aside and a copy was placed at `measure/archive/subject_skin_packs_20261215/`; the test exited 0 with 7 tests passed. The active folder was restored, and the archive copy was removed.
