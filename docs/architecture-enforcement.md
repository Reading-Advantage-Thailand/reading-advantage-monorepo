# Architecture Enforcement

The repository architecture checker prevents new direct database and provider
SDK debt while allowing only the exact ownership roots and reviewed baseline
entries declared by the versioned policy.

## Commands

```bash
pnpm architecture:check
pnpm architecture:check --format json
pnpm architecture:baseline:validate
pnpm architecture:baseline:update
```

`architecture:check` is read-only and non-interactive. It exits with:

- `0` when current findings exactly match the reviewed baselines;
- `1` when there is new debt, removed debt that requires baseline reduction,
  or a path/location change requiring review; and
- `2` when policy, baseline, parsing, resolution, configuration, or I/O cannot
  be validated safely.

Human diagnostics identify the rule, evidence kind, repository-relative path,
line, column, resolved target, and required status. JSON output contains the
same bounded, secret-safe facts. Neither format includes source bodies,
credentials, or absolute machine paths.

## CI mode and the local pin

CI skips only the analyzer input snapshot pin comparison. The local full check
keeps the pin:

```bash
pnpm architecture:check --skip-input-snapshot-pin
pnpm architecture:check
```

The CI step adds `--policy v2`, because the maintained v2 baselines replace the
frozen v1 debt. The local full check keeps the committed default policy.

## Reconcile the v2 baselines

The reconcile command previews one four-file transaction. The preview does not
change the four files, and it prints the plan hash. The acknowledged run writes
the manifest, the ownership map, and the two v2 baselines:

```bash
pnpm architecture:reconcile --policy v2 --owner <owner-id> --rationale "<reason>" \
  --review-evidence <path>
pnpm architecture:reconcile --policy v2 --owner <owner-id> --rationale "<reason>" \
  --review-evidence <path> --acknowledge --expected-plan-hash <plan-hash>
```

The accepted manifest binds an owner id that matches `[a-z][a-z0-9-]{0,63}`,
such as `monorepo-architecture`. The acknowledged run enforces that pattern
when it validates the committed manifest; the preview accepts any `--owner`
value. The rationale states why the new entries are accepted. The acknowledged run
needs the plan hash of the reviewed preview. A staged baseline delta needs
review evidence, so a candidate manifest without a review record cannot write.

### Review a list change

The maker is the person or model that changes the list. A second model is the
reviewer. The maker works in a worktree with a clean HEAD. Commit the source
change and the pin refresh before step 1. Use the same `--owner`, `--rationale`,
and `--review-evidence` values in all runs.

1. **Preview.** The maker runs the first command. No file exists at `<path>`, so
   the command writes the request file there. It prints the number of additions,
   removals, and renames. It exits with code 1.
2. **Review.** The reviewer reads the request file and the code at
   `reviewedCommit`. The reviewer checks each entry:
   - The file holds the import or use at that line.
   - The owner is the owner of that file.
   - The rationale is true for that entry.
   - A rename between two files has a rationale that is true for the new file.
   - A removed use is gone from the code.
3. **Record.** The reviewer fills `maker`, `reviewer`, and `result` in the file.
   Each id has the form `run-<run id>`. The accepted value of `result` is
   `accepted`. The reviewer changes no other field.
4. **Second preview.** The maker runs the first command again. The command
   checks the evidence, stages the review record, and prints the plan hash. It
   exits with code 1.
5. **Write.** The maker runs the second command with that plan hash. The command
   writes the four files and validates them. It exits with code 0.
6. **Commit.** The maker commits the changed list files, the manifest, and the
   evidence file in one commit.
7. **Check.** `pnpm architecture:check --policy v2` exits 0. The write needs no
   pin refresh after it.

When the reviewer does not accept the request, delete the request file, correct
the cause, and start at step 1.

### Evidence place

The evidence path is
`packages/architecture-enforcement/src/config/reviews/<name>.json`. The name
starts with a lower-case letter or a digit. It holds at most 128 lower-case
letters, digits, `_`, and `-`. Use `<track_id>.json`. A second write of one
track uses `<track_id>-2.json`, and so on. A committed evidence file never
changes. Old evidence files stay as history.

### Merge two list changes

Two branches can both change the list. After their merge, take the manifest and
both list files complete from one side. Never merge their text. Then refresh and
commit the pins, and start at step 1.

### Refusals

Each refusal of the reconcile command leaves the manifest, the ownership map,
and both list files unchanged. The command applies the evidence checks in the
order of the table.

| Case | Message |
| --- | --- |
| The path is outside the evidence place | `Review evidence path is not allowed: <path>` |
| `result` is not `accepted` | `Review evidence is invalid: the review is not accepted` |
| The file is not JSON, or its format is not exact | `Review evidence is invalid: the format is not exact` |
| `maker` equals `reviewer` | `Review evidence is invalid: the reviewer is the maker` |
| `reviewedCommit` is not HEAD | `Review evidence is invalid: it names another commit` |
| The evidence holds another change, a part of the change, or other list files | `Review evidence is invalid: it names another change` |
| A write has no review record | `V2 reconciliation refuses a staged baseline delta without a review record` |

A change of the evidence file between step 4 and step 5 also refuses the write.
After the commit, a missing or changed evidence file makes the manifest invalid,
and `pnpm architecture:check --policy v2` exits 2.

The command compares the two ids that the reviewer writes. It cannot prove who
the reviewer is. The run log and the card review show this.

## Refresh the v2 manifest pins

After a change to an analyzed file, refresh the five pinned analyzer values:

```bash
pnpm architecture:pin:refresh
pnpm architecture:pin:refresh --acknowledge
pnpm architecture:pin:refresh --acknowledge --budget-s 1500
```

The first command prints the old value and the new value of each field. It
writes nothing and exits non-zero while a value differs. The acknowledged
command writes the canonical manifest, then validates it. A failed validation
restores the previous bytes. CI never runs the refresh command.

A refresh that needs more time than one run has continues as a series of runs.
`--budget-s <n>` sets the time budget of one run in whole seconds. The default
is 1500, so that a run fits the 1800 s job cap with a margin. Each run prints a
`step=` line for each step and a `modules_done=` line after each module batch.

The run keeps finished module findings in
`.cache/architecture-pin-refresh/checkpoint.json` under the repository root.
`.gitignore` ignores `.cache`, so the store is outside git. The store is valid
for one Git commit. A commit or a change under
`packages/architecture-enforcement` discards the store, and the next run starts
from scratch. The store holds no hash and no checksum.

Exit code 0 means the manifest is current or written. Exit code 1 means a
preview has pending changes. Exit code 2 means a failure. Exit code 3 means a
partial run: the store holds new modules, and the same command must run again.
A run that stores no new module exits with code 2.

## Remediation

Fix a database finding by moving queries and database-client construction into
the owning backend module or approved PostgreSQL adapter. Fix a provider
finding by calling the internal AI, storage, or integration interface and
keeping vendor SDK construction inside its exact provider adapter.

Do not add wildcard exceptions, directory exemptions, generated-file
exclusions, or hand-edited baseline entries. Exact test exceptions are limited
to reviewed test and fixture files and cannot exempt production siblings.

When remediation removes a reviewed violation, the normal check reports
`baseline-reduction-required`. Review the removal, preview the replacement,
then acknowledge the reduction:

```bash
pnpm architecture:baseline:update
pnpm architecture:baseline:update --acknowledge
```

The first command never writes and exits non-zero while a change is pending.
An acknowledged update writes only after successful analysis and strict
baseline validation.

Accepting deliberate new debt is exceptional and requires an accountable owner
and a meaningful reviewed rationale:

```bash
pnpm architecture:baseline:update --acknowledge \
  --owner backend-platform \
  --rationale "Temporary reviewed boundary debt with a dated removal plan."
```

Existing and renamed findings retain their prior owner and rationale. New
findings without valid review metadata fail without changing either baseline.
Commit baseline changes only with the approving Measure track and review
evidence.

## CI and Doctor

GitHub CI runs `pnpm architecture:check --skip-input-snapshot-pin --policy v2`.
`measure/doctor.sh` runs the local full check `pnpm architecture:check`. CI
never runs the baseline-update or pin-refresh command. A failing check must be
remediated or explicitly reviewed through the update workflow; it must not be
bypassed with a shell fallback.
