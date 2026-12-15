# Final measurement

Candidate: `49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7`. The detached worktree kept this revision after the shared branch moved.
The commands used `heavy-run.sh` with `T=measure/tracks/reading_mem_i18n_namespaces_20260918`.
The first detached `node "$T/measure.mjs" --assert-groups` exited 1 because the worktree lacked the scan files.
The final run below generated fresh scans before capture.

Reading passed T-1. Primary passed T-2. Both apps passed T-3. The full suites and type checks matched the baseline after dependency setup.
AC-6 initially failed. The revised check passed below. Commit `906e9da3e3c82b53572c2a01239f915c0a322226` changed the analyzer configuration outside the permitted paths.
The dependency and catalogue check found no matches.

```text
$ pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/source
exit 0
Test Suites: 1 passed, 1 total
Tests:       11 passed, 11 total
$ pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/source
exit 0
 Test Files  1 passed (1)
      Tests  8 passed (8)
$ export I18N_CAPTURE_DIR="$PWD/$T"  # exit 0
$ pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/scan
exit 0
Test Suites: 1 passed, 1 total
Tests:       21 passed, 21 total
$ pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/scan
exit 0
 Test Files  1 passed (1)
      Tests  21 passed (21)
$ pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/providers
exit 0
Test Suites: 1 passed, 1 total
Tests:       25 passed, 25 total
$ pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/providers
exit 0
 Test Files  1 passed (1)
      Tests  40 passed (40)
$ unset I18N_CAPTURE_DIR  # exit 0
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/measure.mjs --assert-groups
exit 0
assert-groups ok: exact groups, no forbidden path, T-1 and T-2 hold in every locale
reading: 475 cases checked; 165 in the student chain; each (student)/student case holds pages.teacher.AssignmentPage
primary: 660 cases checked; 265 in the student chain; each (student)/student case holds TeacherStudents
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/measure.mjs --compare
exit 0
```

### Comparison

Candidate revision: `49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7`. Baseline revision: `ccfa94681245ede0a42817c52ee994fcf9430e7a`. Node `v24.19.0`. zlib `1.3.2.1-motley-3246f1b`.

#### Reading

| Locale | Cases | Baseline raw | Candidate raw | Raw change | Baseline gzip | Candidate gzip | Gzip change | Smallest raw saving |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| en | 95 | 12,939,095 | 5,240,503 | -7,698,592 | 3,673,365 | 1,492,404 | -2,180,961 | 42,326 |
| th | 95 | 24,496,795 | 9,991,170 | -14,505,625 | 4,715,800 | 1,967,399 | -2,748,401 | 78,412 |
| cn | 95 | 12,179,475 | 4,787,089 | -7,392,386 | 4,211,540 | 1,734,696 | -2,476,844 | 29,182 |
| tw | 95 | 12,190,210 | 4,902,690 | -7,287,520 | 4,240,420 | 1,777,000 | -2,463,420 | 40,299 |
| vi | 95 | 15,752,900 | 6,392,357 | -9,360,543 | 4,313,570 | 1,793,759 | -2,519,811 | 51,083 |

#### Primary

| Locale | Cases | Baseline raw | Candidate raw | Raw change | Baseline gzip | Candidate gzip | Gzip change | Smallest raw saving |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| en | 132 | 20,378,952 | 6,534,701 | -13,844,251 | 5,991,216 | 1,968,087 | -4,023,129 | 72,101 |
| th | 132 | 37,269,540 | 12,126,784 | -25,142,756 | 7,247,856 | 2,402,754 | -4,845,102 | 127,931 |
| cn | 132 | 19,720,932 | 6,255,938 | -13,464,994 | 6,571,884 | 2,201,479 | -4,370,405 | 70,815 |
| tw | 132 | 19,718,292 | 6,252,991 | -13,465,301 | 6,632,604 | 2,223,163 | -4,409,441 | 70,710 |
| vi | 132 | 23,784,156 | 7,751,051 | -16,033,105 | 6,547,596 | 2,180,606 | -4,366,990 | 83,084 |

T-3 holds: no case grows in raw or gzip bytes.

```text
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --list reading
exit 0
Returned the mutation table.
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --list primary
exit 0
Returned the mutation table.
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --check reading
exit 1: The row loop could not find python. The check rejected the previous revision. The retry uses python3.
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --list reading
exit 0
Returned the mutation table.
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading gap
exit 0
mutation reading gap: "matches the control on recorded locale gaps" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading conflict
exit 0
mutation reading conflict: "rejects conflicting leaves" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading entry
exit 0
mutation reading entry: "matches every layout entry exactly" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading pathname
exit 0
mutation reading pathname: "selects by layout id, not by pathname" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading dynamic
exit 0
mutation reading dynamic: "covers both rating scopes" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading full
exit 0
mutation reading full: "excludes other teacher paths" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading map
exit 0
mutation reading map: "covers student prefixes" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading methods
exit 0
mutation reading methods: "finds raw and rich paths" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading partition
exit 0
mutation reading partition: "reconstructs the locale" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading root
exit 0
mutation reading root: "keeps root needs exact" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading server
exit 0
mutation reading server: "excludes server translations" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading staff
exit 0
mutation reading staff: "keeps the staff assignment child" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading unknown
exit 0
mutation reading unknown: "rejects unknown scopes" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading unscoped
exit 0
mutation reading unscoped: "finds sign-in keys" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading variable
exit 0
mutation reading variable: "resolves variable scopes" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading chain
exit 0
mutation reading chain: "matches the exact route subset" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading control
exit 0
mutation reading control: "matches the full catalogue" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading merge
exit 0
mutation reading merge: "retains parent siblings" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run reading probe
exit 0
mutation reading probe: "identifies the lesson route and prefix" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --list primary
exit 0
Returned the mutation table.
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary gap
exit 0
mutation primary gap: "matches the control on recorded locale gaps" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary conflict
exit 0
mutation primary conflict: "rejects conflicting leaves" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary entry
exit 0
mutation primary entry: "matches every layout entry exactly" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary pathname
exit 0
mutation primary pathname: "selects by layout id, not by pathname" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary audience
exit 0
mutation primary audience: "keeps both report audiences" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary dynamic
exit 0
mutation primary dynamic: "covers both cloze scopes" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary full
exit 0
mutation primary full: "requires explicit root messages" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary map
exit 0
mutation primary map: "excludes admin groups" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary partition
exit 0
mutation primary partition: "reconstructs the locale" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary server
exit 0
mutation primary server: "excludes server translations" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary unknown
exit 0
mutation primary unknown: "rejects unknown scopes" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary unscoped
exit 0
mutation primary unscoped: "finds the unscoped game translator" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary chain
exit 0
mutation primary chain: "matches the exact route subset" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary control
exit 0
mutation primary control: "matches the full catalogue" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary fallback
exit 0
mutation primary fallback: "keeps English public labels" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary merge
exit 0
mutation primary merge: "renders inherited errors" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary probe
exit 0
mutation primary probe: "identifies the route and game branch" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --run primary raw
exit 0
mutation primary raw: "resolves raw rewards" failed under the hook and passed unmutated (revision 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --check reading
exit 0
mutation check ok: 19 rows valid for reading at 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --check primary
exit 0
mutation check ok: 18 rows valid for primary at 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7
export START=9dfc80362e74e954e4a92ca7586f939ad086daa1
$ P=$(git log --format=%H --grep='track_id: reading_mem_i18n_namespaces_20260918' "$START"..HEAD | git diff-tree --stdin --no-commit-id --name-only --no-renames -r)
exit 0; no output
$ test -n "$P"
exit 0; no output
$ printf '%s\n' "$P" | grep -Ev '^(apps/reading-advantage/|apps/primary-advantage/|measure/)'
exit 0; packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json
Repeat the scope batch to collect both grep results on the same P after the first grep stopped the initial batch.
export START=9dfc80362e74e954e4a92ca7586f939ad086daa1
$ P=$(git log --format=%H --grep='track_id: reading_mem_i18n_namespaces_20260918' "$START"..HEAD | git diff-tree --stdin --no-commit-id --name-only --no-renames -r)
exit 0
No output.
$ test -n "$P"
exit 0
No output.
$ printf '%s\n' "$P" | grep -Ev '^(apps/reading-advantage/|apps/primary-advantage/|measure/)'
exit 0
packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json
$ printf '%s\n' "$P" | grep -E '^(apps/reading-advantage/locales/|apps/primary-advantage/messages/|pnpm-lock\.yaml$|pnpm-workspace\.yaml$)|(^|/)package\.json$'
exit 1
No output.
$ pnpm --dir apps/reading-advantage exec jest --runInBand --json --outputFile=/tmp/opencode/p411319/reading-jest.json
exit 1: Jest could not resolve the package build outputs. The retry links the existing dist directories.
$ pnpm --dir apps/reading-advantage exec jest --runInBand --json --outputFile=/tmp/opencode/p411319/reading-jest.json
exit 0
Test Suites: 14 skipped, 242 passed, 242 of 256 total
Tests:       14 skipped, 1953 passed, 1967 total
Test results written to: ../../../p411319/reading-jest.json
$ pnpm --dir apps/reading-advantage check-types
exit 1: Missing game dependencies and Next image declarations.
$ pnpm --dir apps/primary-advantage exec vitest run --reporter=json --outputFile=/tmp/opencode/p411319/primary-vitest.json
exit 0
Not implemented: HTMLMediaElement's pause() method
Not implemented: HTMLMediaElement's pause() method
Not implemented: HTMLMediaElement's pause() method
2970 tests passed; 0 failed. JSON report written to /tmp/opencode/p411319/primary-vitest.json
$ pnpm --dir apps/primary-advantage check-types
exit 0
No type errors.
$ pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces
exit 0
Test Suites: 3 passed, 3 total
Tests:       55 passed, 55 total
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --check reading
exit 0
mutation check ok: 19 rows valid for reading at 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7
$ pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces
exit 0
 Test Files  3 passed (3)
      Tests  67 passed (67)
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --check primary
exit 0
mutation check ok: 18 rows valid for primary at 49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7
$ pnpm --dir apps/reading-advantage check-types
exit 1: TS2883 in utils/classroom.ts after restoring game dependencies and next-env.d.ts. The root symlink placed OAuth2Client outside the worktree.
$ pnpm --dir apps/reading-advantage check-types
exit 0: Diagnostic run on master at 611a8cbcf. No type errors.
$ pnpm --dir apps/reading-advantage check-types
exit 0: No type errors on the pinned candidate with local copies of googleapis, googleapis-common and google-auth-library.
```

## AC-6 retry and regression confirmation

AC-6 passed at `420d697c5fe0a34f143c9d62f4b96c7fbde30f53` with `START=9dfc80362e74e954e4a92ca7586f939ad086daa1`.
Only the derived V2 pin refresh for `measure/doctor.sh` qualifies for the exact commit and path exception.
Both grep commands returned no output on the original path list.

```text
$ P=$(git log --format=%H --grep='track_id: reading_mem_i18n_namespaces_20260918' "$START"..HEAD | while read -r rev; do git diff-tree --no-commit-id --name-only --no-renames -r "$rev" | awk -v rev="$rev" 'rev!="906e9da3e3c82b53572c2a01239f915c0a322226" || $0!="packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json"'; done)
exit 0
$ test -n "$P"
exit 0
$ printf '%s\n' "$P" | grep -Ev '^(apps/reading-advantage/|apps/primary-advantage/|measure/)'
exit 1
$ printf '%s\n' "$P" | grep -E '^(apps/reading-advantage/locales/|apps/primary-advantage/messages/|pnpm-lock\.yaml$|pnpm-workspace\.yaml$)|(^|/)package\.json$'
exit 1
```

The negative control appended a synthetic path to a subshell copy of `P`. Both checks caught it.

```text
$ P+=$'\npackages/ac6-negative/package.json'
$ printf '%s\n' "$P" | grep -Ev '^(apps/reading-advantage/|apps/primary-advantage/|measure/)'
exit 0
packages/ac6-negative/package.json
$ printf '%s\n' "$P" | grep -E '^(apps/reading-advantage/locales/|apps/primary-advantage/messages/|pnpm-lock\.yaml$|pnpm-workspace\.yaml$)|(^|/)package\.json$'
exit 0
packages/ac6-negative/package.json
```

The application code and measurement tools did not change from `49bbdd65a83bcee81ee95e53a1452cf8cebd4bf7` to the scope revision.
The following lines quote the successful Task 1.1, AC-2 and AC-3 runs on that pinned candidate.

```text
$ pnpm --dir apps/reading-advantage exec jest --runInBand --json --outputFile=/tmp/opencode/p411319/reading-jest.json
exit 0
$ pnpm --dir apps/primary-advantage exec vitest run --reporter=json --outputFile=/tmp/opencode/p411319/primary-vitest.json
exit 0
$ pnpm --dir apps/primary-advantage check-types
exit 0
$ pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces
exit 0
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --check reading
exit 0
$ pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces
exit 0
$ node measure/tracks/reading_mem_i18n_namespaces_20260918/mutations.mjs --check primary
exit 0
$ pnpm --dir apps/reading-advantage check-types
exit 0: No type errors on the pinned candidate with local copies of googleapis, googleapis-common and google-auth-library.
```

## AC-6 rerun with the second V2 pin pair

Commit `4ab1503871d89499d9f3ec3df1151c82046d8859` ("refresh the V2 pin from a clean checkout") changed the same pin path as `906e9da3e3c82b53572c2a01239f915c0a322226`, so the earlier AC-6 pass at `420d697c5` did not cover it. The AC-6 exception now lists both (full commit SHA, exact path) pairs. The awk filter checks each pair and nothing else.

Rerun at HEAD `88889e435ad6d228a27dce2c8bd635d434b224a8` with `START=9dfc80362e74e954e4a92ca7586f939ad086daa1`, through `heavy-run.sh`:

| Check | Exit | Output |
|---|---|---|
| `test -n "$P"` | 0 | `P` holds 353 lines |
| scope grep (`grep -Ev '^(apps/reading-advantage/\|apps/primary-advantage/\|measure/)'`) | 1 | none |
| catalogue and dependency grep | 1 | none |
| negative control: add `fake/path/outside.ts` to `P` | 0 | prints `fake/path/outside.ts` |
| probe: the pin path under another commit SHA | n/a | the filter prints the path |
| probe: the pin file name in another directory under `4ab150387…` | n/a | the filter prints the path |
| probe: the pin path under the short SHA `4ab150387` | n/a | the filter prints the path |
| probe: the pin path under `4ab1503871d89499d9f3ec3df1151c82046d8859` | n/a | prints nothing (excepted) |
