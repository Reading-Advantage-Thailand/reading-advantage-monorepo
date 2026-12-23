# Spec: Architecture list: review record format

Track id: `architecture_review_record_format_20261223`. Lane: standard, with Review B.

All line numbers are at commit `a950b6bdf`. The package code is equal at `346bb8eec`; only list files under `src/config/` differ.

Short names in this spec:

- `VAL` is `packages/architecture-enforcement/src/v2-manifest-validation.ts`.
- `REC` is `packages/architecture-enforcement/src/architecture-reconciliation.ts`.
- `CLI` is `packages/architecture-enforcement/src/architecture-reconciliation-cli.ts`.
- `PIN` is `packages/architecture-enforcement/src/architecture-pin-refresh-cli.ts`.
- `CONFIG` is `packages/architecture-enforcement/src/config`.
- The **list** is `CONFIG/baselines/database.v2.json` and `CONFIG/baselines/provider.v2.json`.
- The **manifest** is `CONFIG/analyzer-reconciliation.v2.json`.
- The **change** is the difference between the committed list and the list that a write proposes.
- The **pins** are the five manifest values that the pin refresh writes.

## 1. Problem

The command `pnpm architecture:reconcile --policy v2 --acknowledge` refuses each write of a real change. No valid review record can exist for a real change.

| Fact | Source |
| --- | --- |
| The gate asks for a review record in the staged manifest. | `REC:1220-1233`, called at `REC:1270` |
| The preview copies the committed `reviews` value, which is `[]`. No input can add a record. | `REC:805-819` |
| The validator accepts only the four evidence paths of an old track, in a fixed role order. | `VAL:105-108`, `VAL:626-631` |
| The evidence must hold empty change lists. | `VAL:656-658` |
| The record must hold the present `reviewSubjectSha256`. That value covers the pins, so each pin refresh changes it. | `VAL:209-219`, `VAL:630`, `PIN:348-358` |
| The pin refresh keeps `reviews` and then validates. A record of the present format makes the next refresh fail. | `PIN:349`, `PIN:383-395` |
| The preview prints counts against the frozen v1 list, not the change. | `CLI:177-198`, `REC:802` |

The last three facts are not in the earlier notes (`measure/tech-debt.md` line 25; `measure/archive/architecture_ci_input_pin_20261110/plan.md` lines 225 to 245).

## 2. Result

- The tool writes the list and the review record. No person and no script edits them.
- One second model reviews the exact change before the write.
- A pin refresh keeps the record valid.
- No new hash field exists, and no hash covers more files.

## 3. The review record

### 3.1 Record in the manifest

A candidate manifest has one of these `reviews` values:

- `[]`, as today.
- One to four records of the old role prefix, as today. Their code does not change.
- Exactly one record with the role `baseline-change`.

The record holds exactly these seven fields. They are the fields of the present format without `reviewSubjectSha256`.

| Field | Type and rule |
| --- | --- |
| `role` | the literal `"baseline-change"` |
| `reviewer` | string that matches `REVIEWER_ID_PATTERN` (`VAL:104`) |
| `result` | the literal `"accepted"` |
| `evidencePath` | string, see 3.3 |
| `evidenceSha256` | SHA-256 of the evidence file bytes; present field |
| `v1ManifestSha256` | the constant `V1_MANIFEST_SHA256`; present field |
| `v2Artifacts` | the three references of the manifest, in the same order; present field |

The field order in the file is the order of this table. The tool makes the record. No person writes it.

### 3.2 Evidence file

The evidence file is one JSON object in strict UTF-8, without a byte order mark, with exactly these fields (a repeated field: section 11):

| Field | Type and rule | Written by |
| --- | --- | --- |
| `role` | the literal `"baseline-change"` | tool |
| `maker` | matches `REVIEWER_ID_PATTERN`; `""` in the request | reviewer |
| `reviewer` | matches `REVIEWER_ID_PATTERN`, not equal to `maker`; `""` in the request | reviewer |
| `result` | the literal `"accepted"`; `"pending"` in the request | reviewer |
| `reviewedCommit` | 40 lower-case hex characters, the HEAD of the preview | tool |
| `v1ManifestSha256` | the constant `V1_MANIFEST_SHA256` | tool |
| `v2Artifacts` | the three references that the write proposes | tool |
| `baselineAdditions` | array of complete list entries (`baselineEntrySchema`), with owner and rationale | tool |
| `baselineRemovals` | array of complete committed entries that the write drops | tool |
| `baselineRenames` | array of `{ previous, entry }`, two complete entries | tool |

- The three arrays hold the change, not the total against v1. The manifest fields with the same names keep their present meaning.
- The order of each array is the order of `compareArchitectureDebt` (`ratchet.ts`).
- The ids of `maker` and `reviewer` are `run-<run id>`, for example `run-15700`. The run log shows who each run is.

### 3.3 Place and name

- Path: `packages/architecture-enforcement/src/config/reviews/<name>.json`.
- The path must match `^packages/architecture-enforcement/src/config/reviews/[a-z0-9][a-z0-9_-]{0,127}\.json$`.
- Name rule: `<track_id>.json`. A second write of one track uses `<track_id>-2.json`, and so on.
- An evidence file never changes after its write is committed. Old evidence files stay as history.

Reason for the place: a track folder moves to the archive at closeout, and the committed manifest then fails. Test fixtures copy the whole `src` folder, so they also copy the evidence. The folder is not an analyzer input (`VAL:128-137`, `VAL:894-912`).

### 3.4 How the record binds the change

- **At the write:** the tool computes the change again and compares it with the evidence. The comparison covers the three arrays, `v2Artifacts`, and `reviewedCommit`. One difference refuses the write.
- **After the write:** the validator checks the evidence bytes, the evidence format, and `v2Artifacts` against the manifest. `v2Artifacts` holds the hash of the complete list, so a record fits one list only.
- The validator does not compute the change again, because the committed tree does not hold the earlier list.
- The validator does not look up `reviewedCommit` in git. A squash merge can remove that commit.

## 4. The order of the commands

The maker works in a worktree with a clean HEAD. The source change and the pin refresh are committed. The preview needs current pins (`REC:362-385`).

`RECONCILE` below is `pnpm architecture:reconcile --policy v2 --owner <owner> --rationale "<reason>" --review-evidence <path>`. All three runs use the same values.

1. **Preview.** The maker runs `RECONCILE`. The evidence file does not exist, so the command writes the request file at `<path>`. It prints the number of additions, removals and renames. Exit code: 1, as for each preview.
2. **Review.** A second model reads the request file and the code at `reviewedCommit`. It checks each entry:
   - The file holds the import or use at that line.
   - The owner is the owner of that file.
   - The rationale is true for that entry.
   - A rename with two different files has a rationale that is true for the new file.
   - A removed use is gone from the code.
3. **Record.** The reviewer fills `maker`, `reviewer` and `result` in the file. It changes no other field.
4. **Second preview.** The maker runs `RECONCILE` again. The tool checks the evidence, stages the record, and prints the plan hash. Exit code: 1.
5. **Write.** The maker runs `RECONCILE --acknowledge --expected-plan-hash <plan hash>`. The tool writes the four files and validates them. Exit code: 0.
6. **Commit.** The maker commits the changed list files, the manifest and the evidence file in one commit.
7. **Check.** `pnpm architecture:check --policy v2` exits 0. No pin refresh is needed after the write (`REC:820-828`).

When the reviewer does not accept, the maker deletes the request file, corrects the cause, and starts at step 1.

After a merge of two branches that both changed the list, the maker takes the manifest and both list files complete from one side. The maker never merges their text. Then the maker refreshes and commits the pins, and starts at step 1.

## 5. Behavior of the code

### 5.1 `VAL`

- Add the strict evidence schema and `parseBaselineChangeReviewEvidence(source: string)`. It returns the parsed evidence or throws a message of section 7, rows 3 and 4. Export the function and the evidence type.
- The preview and the validator decode the evidence bytes as strict UTF-8 before they use the text.
- Bytes that are not valid UTF-8 give row 3 "the format is not exact". A byte order mark is not removed, so it also gives this text.
- Add one check for the committed record. `validateManifestShapeSync` calls it when `reviews` has length 1 and the role is `baseline-change`. All other values go to the present loop (`VAL:723-742`).
- The check gives these errors, in this order:

| Case | Error text |
| --- | --- |
| A record field is unknown, missing or wrong; the path breaks the rule of 3.3; or `v2Artifacts` is not the value of the manifest | `Baseline change review record is invalid` |
| The evidence file does not exist | `Review evidence is missing: <path>` |
| The evidence bytes do not match `evidenceSha256` | present text: `review evidence bytes do not match the manifest` |
| The evidence breaks row 3 or 4 of section 7 | the text of that row |
| `role`, `reviewer`, `result`, `v1ManifestSha256` or `v2Artifacts` differs between record and evidence | `Baseline change review record is invalid` |

- The accepted status does not change. It still needs four old records (`VAL:772-778`), so a `baseline-change` record cannot make a manifest accepted.

### 5.2 `REC`

- `PreviewArchitectureReconciliationOptions` and `ApplyArchitectureReconciliationOptions` get the optional field `reviewEvidencePath`.
- `ArchitectureReconciliationDependencies` gets `readHeadCommit(repoRoot: string): string`. The default runs `git rev-parse HEAD`.
- `ArchitectureReconciliationPreview` gets the optional field `reviewRequest`, the request object of section 3.2.
- The v2 preview checks the path rule first, before the analysis.
- The v2 preview takes the change from `report.comparison` and the entries from the committed and the updated list.

| Case | Staged `reviews` | `reviewRequest` |
| --- | --- | --- |
| The change is empty | the committed value | absent |
| A change, and no path or no file at the path | `[]` | present |
| A change, and a file at the path that passes | one new record | absent |
| A change, and a file at the path that fails | the preview throws | - |

- `assertReviewedStagedDelta` does not change. The apply builds a fresh preview with the same `reviewEvidencePath`, so the present comparison (`REC:1287-1301`) finds a false preview object.
- The preview function writes no file.
- A difference of only the import spelling gives an empty change (section 11).

### 5.3 `CLI`

- Add the option `--review-evidence <path>`. A missing value is an error.
- The value is missing when nothing follows the option, or when the next argument starts with `--`.
- The error text is the present `--review-evidence requires a path`. No other option is lost.
- The command passes the path as a fourth argument to `preview` and `apply` only when the option is present. Existing tests compare the exact argument lists.
- `ArchitectureReconciliationCliDependencies` gets the optional function `writeReviewRequest(repoRoot, path, contents)`. The default makes the folder and writes with the flag `wx`.
- The command writes the request only when three conditions are true: no `--acknowledge`, a path, and a present `reviewRequest`. The bytes are two-space JSON with one newline at the end.
- After that write, standard error names the path and the three numbers. In all other previews, the present text stays.

### 5.4 Files that do not change

- `PIN`, `reconciliation-manifest.ts`, `policy-write-guard.ts` and `.github/workflows/ci.yml`.
- `V2_MANIFEST_KEYS` and each list of hashed paths.

### 5.5 Two existing test files change

- `architecture-v2-route-14d.test.ts`: `createFamilyFixture` copies the committed manifest without its evidence. The fixture sets `reviews` to `[]`.
- `reconciliation-manifest-v2.red.test.ts`, lines 470 to 494: the test accepts only the old prefix in the committed manifest. It must also accept one `baseline-change` record.

Without these changes, the package tests fail on the first commit that holds a real record.

## 6. The state after a write

- `acceptance` stays `{ "status": "candidate", "defaultPolicy": "v1" }`.
- **Next pin refresh:** it keeps the record. The record stays valid, because it holds no pin.
- **Next change:** the tool never uses an old record for it. Without new evidence, the staged `reviews` value is `[]` and the gate refuses. The new record replaces the old record.
- **Migration rule:** the present lists stay as they are, and `reviews: []` stays valid. The first new change starts the records. Its record covers that change only.
- Reason for the migration rule: earlier entries have their own cards and commits, and a review of all old entries gives no new entry. The change against the committed list is small enough to read.

The migration rule covers the counts of today and the earlier script writes:

| Manifest | Additions | Removals | Renames | `reviews` |
| --- | --- | --- | --- | --- |
| Closeout of 2026-11-19 | 255 | 15 | 162 | 0 |
| `346bb8eec` (origin/master) | 335 | 18 | 164 | 0 |
| `a950b6bdf` (My words) | 369 | 18 | 164 | 0 |
| `29029c609` (Auth) | 358 | 18 | 170 | 0 |

## 7. Refusals

Each refusal leaves the manifest, the ownership map and both list files byte-equal.

| # | Case | Result |
| --- | --- | --- |
| 1 | No record, or no file at the path, with `--acknowledge` | present gate text: `V2 reconciliation refuses a staged baseline delta without a review record` |
| 2 | A path outside the rule of 3.3 | `Review evidence path is not allowed: <path>` |
| 3 | `result` is not `accepted`; or the file is not JSON or not the exact format | `Review evidence is invalid: the review is not accepted`; or `Review evidence is invalid: the format is not exact` |
| 4 | `maker` equals `reviewer` | `Review evidence is invalid: the reviewer is the maker` |
| 5 | `reviewedCommit` is not HEAD | `Review evidence is invalid: it names another commit` |
| 6 | Another change, a part of the change, or other `v2Artifacts` | `Review evidence is invalid: it names another change` |
| 7 | The evidence file changes between the second preview and the write | present plan hash error, or row 3 to 6 |
| 8 | After the commit, the evidence file is missing or changed | the manifest is invalid, and `architecture:check` exits 2 |

The tool first decodes the bytes (5.1). It then applies rows 3 to 6 in this order: `result`, format, row 4, row 5, row 6.

Limit of row 4: the tool compares two ids that the reviewer writes. It cannot prove who the reviewer is. The run log and Review A of the card that makes the change show this.

## 8. Compatibility

| Commit | Record format | What it needs |
| --- | --- | --- |
| `346bb8eec` | valid, `reviews` is `[]` | one pin refresh, on the branch of this card |
| `a950b6bdf` | valid, `reviews` is `[]` | one pin refresh after the join with this card |
| `29029c609` | valid, `reviews` is `[]` | one pin refresh after the join with this card |

Reason for the refresh: `VAL`, `REC` and `CLI` are in the implementation hashes (`reconciliation-manifest.ts:95-129`). The new test files are analyzer sources, so they change the report hash. Each refresh is a pin change only. This card does not write the list.

## 9. Real case

The Auth branch joined with the My words branch needs 34 additions and 2 renames. The dry run of 2026-12-23 shows this (`/tmp/opencode/coder-15626/dry/B-ci.log`). The join commit is `42ee2f761`, with the list files of the Auth side.

- The Auth branch without My words needs a pin refresh only (`A-ci.log`, `A-full.log`, `A-preview.log`).
- All 36 new entries are in files of `apps/primary-advantage`. One owner fits all of them.
- The two renames go from `actions/flashcard.ts` to two test files. The entries keep the earlier owner and rationale, as in `a950b6bdf`.
- The planned list equals v1 plus the planned lists of the manifest. A read-only comparison of the dry run files showed this on 2026-12-23.
- Each of the 36 new entries equals the entry with the same key in `a950b6bdf`, except the rationale of the 34 additions. The two renames keep their old rationale.
- The new rationale of the additions, exact: "Reviewed direct import of the schema, the query builder or the test database driver. The tests and the test helper of the Primary flashcards build, fill or read an in-memory database with it. The entry of actions/flashcard.ts is a moved import line."
- Reason: the first text was untrue for 10 of the 34 additions.

This card proves the case in a scratch worktree. The Auth card makes the real write on its own branch, with a new review, because its HEAD is another commit.

## 10. Acceptance criteria

| # | Criterion | Proof |
| --- | --- | --- |
| AC-1 | A manifest with one `baseline-change` record for a real change is valid. | test |
| AC-2 | The validator refuses each case of section 5.1 and row 8 of section 7. It also refuses two records, and this record with the accepted status. The preview and the validator refuse evidence bytes that are not strict UTF-8. | test |
| AC-3 | The manifests of `346bb8eec`, `a950b6bdf` and `29029c609` pass the structural check of the new validator (`validateCurrentState: false`). | command |
| AC-4 | The first preview writes only the request file. Its arrays equal the change exactly. | test |
| AC-5 | Rows 1 to 7 of section 7 refuse, and the four files stay byte-equal. | test |
| AC-6 | A write with accepted evidence ends with `committed`. The manifest holds one record, status `candidate` and default `v1`, and it is valid. | test |
| AC-7 | After a later source change, the acknowledged pin refresh exits 0. The record does not change. | test |
| AC-8 | A second change with no evidence, or with the old evidence, refuses. With new evidence, the new record replaces the old one. | test |
| AC-9 | `architecture-review-gate.test.ts`, `architecture-v2-route-adversarial.test.ts` and `architecture-reconciliation-cli.test.ts` pass without an edit. | command |
| AC-10 | `reconciliation-manifest.ts` has no diff against `346bb8eec`. The record holds no other hash field than the table in 3.1. | command |
| AC-11 | On the branch of this card, both check commands exit 0. Both list files have no diff against `346bb8eec`. | command |
| AC-12 | In the joined tree of section 9, the request holds 34 additions, 0 removals and 2 renames. The write exits 0, and `pnpm architecture:check --policy v2` exits 0. | command |
| AC-13 | In that tree, each of the 36 new entries equals the entry with the same key in `a950b6bdf`, except the rationale of the 34 additions (section 9). | command |
| AC-14 | In that tree, after the write is committed, all tests of the package pass. | command |
| AC-15 | `docs/architecture-enforcement.md` holds the seven steps of section 4 and the merge rule. | review |
| AC-16 | After a change of only an import spelling and a pin refresh, `architecture:check` is clean. A write of only this difference does not commit, and the four files stay byte-equal. | test |

## 11. Out of scope

- The accepted status, its four old records and the owner receipt (`VAL:772-829`). No card plans the change of the default policy.
- More than one owner or rationale for the additions of one write.
- The pairing of renames by file. The tool pairs entries by rule, evidence kind and target (`ratchet.ts`).
- An entry that comes back to its v1 place with another owner or rationale. The present validator refuses that write, and all files stay as they were.
- A CI step that asks for a record when the list changes.
- A review of the entries that are already in the list.
- A change of the pin refresh, of the analyzer, or of the v1 files.
- The real list write on the Auth branch, and the shelved track `architecture_identity_provider_debt_20261111`.
- A change of only an import spelling. The entry keeps its key, because the key does not hold the spelling (`finding-identity.ts`, `ratchet.ts`).
  - The comparison is clean. After a pin refresh, `architecture:check` passes, and no write is needed.
  - A write of only this difference leaves the four files byte-equal. With `reviews: []`, the gate of row 1 refuses it. With a record, its validation fails.
  - The next real change writes the new spelling with it. Its change arrays do not list that entry.
- A field that stands two times in the evidence file. The tool accepts it, and the last value counts. The record binds the bytes of the file.
- A write that brings the list back to exactly the v1 entries. The v2 analyzer always excludes one v1 entry (`ownership-map.ts:169,220`; `ownership-map.v2.json:1394`).
  - So the total against v1 is never zero, and `assertReviewedStagedDelta` stays unchanged.

The first three limits are not in the real case. A change that needs one of them stops, and the Monorepo orchestrator decides.

## 12. Refused alternative

Evidence in the track folder, bound to `reviewSubjectSha256` and the total lists against v1. Reason: each pin refresh changes that hash, so each refresh would need a new review.

## 13. Earlier cases

Each case changed the list without the acknowledged command. Each case is confirmed in git and in the plans.

| Case | Source of the confirmation |
| --- | --- |
| `700ace715` | `measure/archive/reading_mem_query_bounds_20260918/plan.md`, line 212; `measure/archive/credential_rotation_20261206/plan.md`, line 20 |
| `c6ebe6aea` | `measure/archive/credential_rotation_20261206/plan.md`, line 20 |
| `5763cb49f` | `measure/archive/master_ci_green_20261207/plan.md`, line 68 |
| Track `reading_mem_query_bounds_20260918` | `measure/archive/reading_mem_query_bounds_20260918/plan.md`, line 212 |
| Track `primary_my_words_review_20261222` | `measure/runs/primary_my_words_review_20261222/coder-15626.log`: the tool refused the write. The PM accepted the method of the earlier commits, with conditions, on 2026-12-23. |
| Auth branch of `auth_adapter_20261219`, run 15288 | `measure/runs/auth_adapter_20261219/publish-read-0aee4f6e6.json`, point 6. The script is `baseline-write-15288.mts` in the same folder. |
