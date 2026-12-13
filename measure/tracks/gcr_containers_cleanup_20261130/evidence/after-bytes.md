# GCR cleanup: delete and after bytes

Card: `gcr_containers_cleanup_20261130`. Tasks 4 and 5. Bucket: `gs://artifacts.reading-advantage.appspot.com`. Account: `bodangren@gmail.com`. No object content was read or written. No credential is recorded here.

## Authority

PM decision 2026-11-30 05:00 and Daniel's existing approval (Task aEE4V3pDNXpXYlJfdmhjWA, "Yes. Delete and fix settings"). Scope: only the verified unreferenced objects of `containers/images/`.

## Preconditions (2026-12-13 15:07Z to 15:25Z)

| Check | Command | Result |
|---|---|---|
| Rows in the object list | `wc -l candidates-objects.tsv` | 3338 |
| URLs outside the pattern | build `gs://artifacts.reading-advantage.appspot.com/<name>` for each row, then `grep -vc -E '^gs://artifacts\.reading-advantage\.appspot\.com/containers/images/sha256:[0-9a-f]{64}$'` | 0 (no wildcard, no other path, no duplicate) |
| Live count and bytes | `gcloud storage ls -l -r <prefix>` (the `TOTAL:` line) | 3338 objects, 344,903,621,039 bytes |
| Bytes by `du` | `gcloud storage du --summarize <prefix>` | 344,903,621,039 (again at 15:25Z, right before the delete) |
| Newest object time | maximum of the listing times | 2025-04-10T10:33:52Z (not later than 2025-04-10: no writer) |
| Live names against the file | `diff` of the two sorted name lists | empty (0 lines) |
| Running builds | `gcloud builds list --ongoing --project reading-advantage --limit 5` (15:07Z and 15:25Z) | `Listed 0 items.` |
| Kept digests | the 115 `sha256:` values of `inventory.md` against the live digests (`comm -12`) | 0 in common |

## Dry run

`gcloud storage rm` has no `--dry-run` flag (`ERROR: unrecognized arguments: --dry-run`, exit 2). Stand-in: `gcloud storage ls -I < <URL list>` over the same input list. It is slow (about 1 object per second), so it was stopped after 914 URLs. All 914 lines were inside the prefix and on the list (0 outside). The full-list proof is the precondition set above: the live name list equals the file, and every URL matches the strict pattern. The delete used the same input method (`-I`, no wildcard, no `--recursive`).

## Delete

- Command: `gcloud storage rm --read-paths-from-stdin < <the 3338 URLs from candidates-objects.tsv>`
- Start 2026-12-13T15:26:06Z, end 2026-12-13T16:03:18Z. Exit code 0.
- Error lines: none (`grep -ci error` on the log: 0). The log has 3338 `Removing gs://.../containers/images/sha256:...` lines, 0 lines for any other path, 0 duplicate lines, and one `Removing objects:` header.

## After (2026-12-13T16:03Z to 16:08Z)

| Check | Command | Result |
|---|---|---|
| Live objects in the prefix | `gcloud storage ls -r gs://.../containers/images/` and `gcloud storage du --summarize` | both: `One or more URLs matched no objects.` Live objects: 0. Live bytes: 0 |
| Soft-deleted objects in the prefix | `gcloud storage ls --soft-deleted -r gs://.../containers/images/` and count of `sha256:<64 hex>#<generation>` lines | 3338 |
| Whole bucket, bytes | `gcloud storage du --summarize gs://artifacts.reading-advantage.appspot.com` | 55,879,816,123 (before: 400,783,437,162; minus 344,903,621,039 = 55,879,816,123, exact) |
| Whole bucket, live objects | `gcloud storage ls -r gs://.../ \| grep -vcE '/$\|:$\|^$'` | 60,509 (63,847 minus 3,338) |
| Other prefixes | bucket bytes and count equal the before figures of the other prefixes (55,879,816,123 bytes, 60,509 objects) | unchanged |
| Public sample | `curl -sI https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/images/00AupHOP81tBGSikNVEV.png` | HTTP 200 |

## Billing and recovery

The bucket has a 7-day soft delete. Billed bytes of the bucket fall only after the 7-day soft delete window ends (about 2026-12-20, 7 days after 2026-12-13T16:03Z at the latest). The deleted bytes still count as storage until then. The monthly saving is computed after that date.

Until then the objects can be restored with `gcloud storage restore` (for example `gcloud storage restore --all-versions gs://artifacts.reading-advantage.appspot.com/containers/images/**`, or with a single object URL and generation from the `--soft-deleted` listing). This command was not run.

## Security note

A config blob under `containers/images/` held a `SERVICE_ACCOUNT_KEY` value for project `reading-advantage`. The PM must decide the key rotation (not part of this card). The objects stay recoverable until the soft delete ends.
