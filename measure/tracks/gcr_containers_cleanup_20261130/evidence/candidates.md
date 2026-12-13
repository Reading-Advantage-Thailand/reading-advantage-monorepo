# GCR cleanup candidates: `containers/images/` (read-only)

Card: `gcr_containers_cleanup_20261130`. Task 2. Collected 2026-12-13 14:49Z to 15:05Z with read-only `gcloud` and `curl` commands (`list`, `ls`, `du`, `describe`, `get-iam-policy`, `cat` of two small objects, HTTP `GET` and `HEAD`). No delete, update, or deploy command ran. The account was `bodangren@gmail.com`. No credential is recorded here.

## Verdict

All 3338 objects under `gs://artifacts.reading-advantage.appspot.com/containers/images/` are SAFE TO DELETE. No class is AMBIGUOUS or REFERENCED. No unresolved unknown touches this prefix. The exact list is `candidates-objects.tsv` (size in bytes, creation time, object name). Task 4 must delete only names on that list.

## Buckets

Only one legacy Container Registry bucket exists in the 9 projects that were checked: `gs://artifacts.reading-advantage.appspot.com` (project `reading-advantage`, location US multi-region, class STANDARD, created 2023-08-02).

| Project | Buckets (names) | Legacy GCR bucket |
|---|---|---|
| reading-advantage | `artifacts.reading-advantage.appspot.com`, `backupsqldatabase`, `reading-advantage-sales-audio`, `reading-advantage-storytime-app-media-1090865515742`, `reading-advantage_cloudbuild`, `tutor-advantage-verification`, `tutor_advantage_bucket` | yes (the first) |
| primary-advantage | `primary-advantage_cloudbuild`, `primary-app-storage`, `storytime-app-media` | none |
| codecamp-advantage | `codecamp-advantage_cloudbuild` | none |
| www-reading-advantage | `www-reading-advantage_cloudbuild` | none |
| tutor-advantage, ra-channel-512703, science-advantage, xdrama-465205, zhongwen-advantage | none | none |

Bucket settings (`gcloud storage buckets describe`, `get-iam-policy`):

- Lifecycle: none. Versioning: none.
- Soft delete: 604800 seconds (7 days). Deleted objects stay recoverable for 7 days and still count as storage until then.
- Bucket IAM: `projectOwner`, `projectEditor`, `projectViewer`, and `1090865515742-compute@developer.gserviceaccount.com` (`objectAdmin`). No `allUsers` or `allAuthenticatedUsers` binding. The bucket uses fine-grained ACLs (`uniform_bucket_level_access: false`), so public access is per object.
- Public check by anonymous HTTP: `images/00AupHOP81tBGSikNVEV.png` returned 200 (public). `containers/images/sha256:002c8028...` returned 403 (not public).

## Prefix layout and sizes (2026-12-13)

| Prefix | Bytes | Objects | Role |
|---|---:|---:|---|
| `containers/` | 344,903,621,039 | 3,338 | legacy Container Registry data (only child: `containers/images/`) |
| `images/` | 33,714,265,697 | 18,706 | live public article images |
| `tts/` | 17,948,423,199 | 20,463 | live public audio |
| `audios-words/` | 1,715,653,056 | 18,145 | live public word audio (a write on 2026-12-08) |
| `article-images/` | 1,535,475,810 | 1,612 | live public images |
| `audios/` | 908,766,432 | 1,578 | live public audio |
| `test-audios/` | 56,892,136 | 4 | test audio |
| `training-data/` | 339,793 | 1 | training data |
| Whole bucket | 400,783,437,162 | 63,847 | |

The seven non-container prefixes add up to 55,879,816,123 bytes (about 55.9 GB). This matches the PM figure of about 55.7 GB of publicly served live content. The live content is in `images/`, `tts/`, `audios-words/`, `article-images/`, `audios/`, `test-audios/`, and `training-data/`. No live content is under `containers/images/`. The reading app builds public URLs on this bucket for these prefixes only (`apps/reading-advantage/lib/gcs-url.ts`, `utils/uploadToBucket.ts`). No code path names `containers/`.

## Objects under `containers/images/`

- Count: 3338. Bytes: 344,903,621,039 (321.22 GiB). Listing command and `du` agree.
- Every name matches `containers/images/sha256:<64 hex>` (0 other names). The listing has no tag file and no manifest path. Container Registry stores layer blobs, image config JSON, and manifests all as `sha256:` objects in this prefix.
- Creation times: oldest 2023-10-11T10:55:32Z, newest 2025-04-10T10:33:52Z. Objects created since 2026-11-13 (30 days): 0. Objects created after 2025-04-10: 0.

Classes by size (the name does not give the type; two small objects were read to check):

| Class | Objects | Bytes | What it is |
|---|---:|---:|---|
| 1 KiB or less | 646 | 115,897 | tiny gzip layers (a 160-byte object is a gzip stream) |
| over 1 KiB to 1 MiB | 774 | 126,571,140 | small layers and image config JSON (a 28 KB object is an image config) |
| over 1 MiB to 100 MiB | 1,163 | 39,316,463,485 | layers |
| over 100 MiB | 755 | 305,460,470,517 | layers (base images, node and build layers) |

## Reference checks

| # | Check (command) | Result |
|---|---|---|
| a | `gcloud container images list --repository=<host>/<project>` for hosts `gcr.io`, `us.gcr.io`, `eu.gcr.io`, `asia.gcr.io` and projects `reading-advantage`, `primary-advantage`, `codecamp-advantage`, `www-reading-advantage` | exit 1 for all 16: HTTP 404 `NAME_UNKNOWN Repository ... not found` |
| a2 | `curl -H "Authorization: Bearer <token>" https://<host>/v2/<project>/tags/list` for the same 16 pairs (token not recorded) | 404 for all 16 (one first call returned a connection error `000`; the retry returned 404) |
| b | `gcloud artifacts repositories list --project <p>` for the 4 projects | exit 0. 10 repositories, all `DOCKER STANDARD_REPOSITORY` in Artifact Registry: 7 in `reading-advantage` (`accounting`, `accounts`, `codecamp`, `marketing`, `sales-advantage`, `tutor-advantage`, `web`), `primary-advantage-repo`, `codecamp`, and `web`. No `gcr.io` repository. Nothing serves this bucket |
| c | Kept digests in `inventory.md` (115 distinct `sha256:` values) against the 3338 bucket object digests | 0 in common. No kept Cloud Run image digest is an object here |
| d | `git grep -E 'gcr\.io/(reading-advantage\|primary-advantage\|codecamp-advantage\|www-reading-advantage)'` over the repository | 0 matches (exit 1) |
| e | `git grep 'containers/images'` outside this card | 1 match, `measure/tracks.md:55`, the card line itself. No code, script, workflow, or `.github` file uses it |
| f | `git grep gcr.io` without the builder images (`gcr.io/cloud-builders/*`, `gcr.io/google.com/cloudsdktool/*`) | 0 live references. Matches only in archived evidence and test fixtures (`gcr.io/x/y`) |
| g | `git grep -l artifacts.reading-advantage.appspot.com` | app code under `apps/reading-advantage` and `packages/reading-advantage-scripts` that builds public image and audio URLs, plus docs and audits. All use live prefixes (`images/`, `audios*/`, `tts/`, `article-images/`) |
| h | `gcloud builds triggers describe deploy-test --project reading-advantage --format=yaml` | exit 0. `disabled: true`, branch `^dev$`, file `web/cloudbuild.yaml`. Substitutions name `appspot.com` only as `_NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: reading-advantage.appspot.com` (the Firebase storage bucket). No `gcr.io` and no `containers/` |
| i | `gcloud builds triggers describe Main --project reading-advantage --format=yaml` | exit 0. `disabled: true`, branch `^main$`, same file and same substitution pattern. No `gcr.io` and no `containers/` |
| j | `gcloud functions list`, `gcloud container clusters list`, `gcloud workflows list` for the 4 projects | the APIs are disabled (`PERMISSION_DENIED ... has not been used`). No function, cluster, or workflow exists. `gcloud compute instances list` returned no instance in `reading-advantage`, `primary-advantage`, `codecamp-advantage` (API off in `www-reading-advantage`) |
| k | Cloud Run services, revisions, and jobs | see `inventory.md`: Artifact Registry only, 0 `gcr.io/<project>` reference |
| l | Writers in the last 30 days (`gcloud storage ls -l --recursive` of the prefix) | none. The newest object is 2025-04-10T10:33:52Z (247 days old). The prefix size is unchanged since the 2026-11-29 evidence (344,903,621,039 bytes) |
| m | Anonymous HTTP `HEAD` of one `containers/images/` object | 403. The prefix is not publicly served |

The two unknown triggers (`deploy-test`, `Main`) are now read. Both are disabled. Neither names `gcr.io` or the bucket path. The unknown from `inventory.md` is closed. The file `web/cloudbuild.yaml` is still not in this repository, but a disabled trigger cannot run and cannot read the bucket.

## Verdict per class

All four size classes get the same verdict, because the reference test does not depend on the object type. Container Registry no longer serves any repository from this bucket, and no consumer names it.

| Class | Verdict | Why |
|---|---|---|
| 1 KiB or less (646) | SAFE TO DELETE | checks a, a2, b, c, d to m: no registry, no consumer, no writer |
| over 1 KiB to 1 MiB (774) | SAFE TO DELETE | same |
| over 1 MiB to 100 MiB (1,163) | SAFE TO DELETE | same |
| over 100 MiB (755) | SAFE TO DELETE | same |
| Any other path in the bucket (`images/`, `tts/`, `audios*/`, `article-images/`, `test-audios/`, `training-data/`) | REFERENCED (never) | live public content, about 55.9 GB |

## Conditions for task 4

1. Delete only the names in `candidates-objects.tsv`. Every name matches `^containers/images/sha256:[0-9a-f]{64}$`.
2. Before the delete, list the prefix again. Fail closed if the count is not 3338, the bytes are not 344,903,621,039, or any object is newer than 2025-04-10T10:33:52Z.
3. Soft delete keeps deleted objects for 7 days. The billed size falls only after that. The after-bytes record must say this.

## Security note

The two sample objects that were read show that at least one image config blob under this prefix holds a service account key in its `ENV` list (`SERVICE_ACCOUNT_KEY`, project `reading-advantage`). The key value is not recorded here. Deletion removes the blob after the 7-day soft delete period. The key must be checked: if it is still active, rotate or revoke it, because the blob has existed since 2024. This check is outside the scope of this card. The PM must route it to the credential rotation owner (`measure/archive/credential_rotation_20261206/plan.md` is the related card).
