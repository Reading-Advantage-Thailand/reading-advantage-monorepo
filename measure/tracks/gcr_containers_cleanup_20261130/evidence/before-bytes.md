# GCR cleanup: before bytes and concurrency check (read-only)

Card: `gcr_containers_cleanup_20261130`. Task 3. Collected 2026-12-13 between 14:49Z and 15:05Z. Read-only commands only. No credential is recorded here.

## Before bytes

Bucket: `gs://artifacts.reading-advantage.appspot.com` (STANDARD, US multi-region, soft delete 7 days, no lifecycle, no versioning).

| Scope | Bytes | Objects | Time (UTC) | Command |
|---|---:|---:|---|---|
| `containers/images/` (scoped prefix) | 344,903,621,039 (321.22 GiB) | 3,338 | 2026-12-13T14:51Z (list), 15:04Z (`du`) | `gcloud storage du --summarize gs://artifacts.reading-advantage.appspot.com/containers/images/` and `gcloud storage ls -l --recursive gs://artifacts.reading-advantage.appspot.com/containers/images/` (the `TOTAL:` line) |
| Whole bucket | 400,783,437,162 | 63,847 | 2026-12-13T15:04Z | `gcloud storage du --summarize gs://artifacts.reading-advantage.appspot.com` |
| Other prefixes (live public content) | 55,879,816,123 | 60,509 | 2026-12-13T14:45Z to 15:02Z | see the table below |

Per prefix outside the scope (bytes from `gcloud storage du --summarize <prefix>`; counts from `gcloud storage ls --recursive <prefix> | grep -vc -E '/$|:$|^$'`):

| Prefix | Bytes | Objects |
|---|---:|---:|
| `images/` | 33,714,265,697 | 18,706 |
| `tts/` | 17,948,423,199 | 20,463 |
| `audios-words/` | 1,715,653,056 | 18,145 |
| `article-images/` | 1,535,475,810 | 1,612 |
| `audios/` | 908,766,432 | 1,578 |
| `test-audios/` | 56,892,136 | 4 |
| `training-data/` | 339,793 | 1 |

The scoped prefix and the 2026-11-29 evidence agree (344,903,621,039 bytes both times): nothing wrote to `containers/images/` in 14 days. The live prefixes grew a little (`images/` was 33,707,088,381 bytes on 2026-11-29). The whole-bucket total after task 4 must equal 400,783,437,162 minus 344,903,621,039 = 55,879,816,123 bytes, plus any normal growth of the live prefixes. Soft delete keeps removed bytes for 7 days, so the billed size falls only after that.

## Concurrent infrastructure change

Time of check: 2026-12-13T14:58Z. Source of the CD run: push `41dc088cc` triggered CD at 2026-12-13T13:55Z.

Newest Cloud Run revision per service (`gcloud run revisions list --service <s> --limit 1 --sort-by='~metadata.creationTimestamp'`). Revisions created in the last 24 hours:

| Project | Service | Newest revision | Created (UTC) |
|---|---|---|---|
| reading-advantage | accounting | accounting-00035-waf | 2026-12-13T14:07Z |
| reading-advantage | accounts | accounts-00044-gah | 2026-12-13T14:08Z |
| reading-advantage | codecamp-advantage | codecamp-advantage-00044-qen | 2026-12-13T14:09Z |
| reading-advantage | marketing | marketing-00049-fab | 2026-12-13T14:15Z |
| primary-advantage | storytime-app | storytime-app-00060-xuw | 2026-12-13T14:03Z |
| primary-advantage | primary-advantage-app | primary-advantage-app-00175-wiy | 2026-12-13T14:11Z |
| www-reading-advantage | www-reading-advantage | www-reading-advantage-00286-gd7 | 2026-12-13T06:34Z |

These 6 deploys from 14:03Z to 14:15Z follow the CD run of push `41dc088cc` (13:55Z). The `www` deploy at 06:34Z is earlier. The other 18 services have no new revision in 24 hours (newest dates: 2026-12-10 for the tutor stack, 2026-12-08 for `reading-advantage-web`, 2026-12-02 for `reading-advantage-review`, 2026-09-24 for `sales-advantage` and `codecamp-advantage` in project `codecamp-advantage`).

All new revisions use Artifact Registry images. None of the deploys reads or writes the legacy bucket. The evidence in `inventory.md` (Artifact Registry only) holds for the new revisions, and the scoped prefix size did not change.

Builds (`gcloud builds list --project <p> --limit 10`, and `--ongoing`):

- `reading-advantage`: the 10 newest builds are SUCCESS except one FAILURE at 2026-12-13T06:24:42Z. The newest are 14:01:01Z, 14:01:00Z, 14:00:53Z, 14:00:39Z.
- `primary-advantage`: newest builds 14:00:59Z and 14:00:44Z, SUCCESS.
- `www-reading-advantage`: newest build 2026-12-13T06:26:54Z, SUCCESS.
- `codecamp-advantage`: newest build 2026-09-24, SUCCESS.
- `gcloud builds list --ongoing` returned nothing in the 4 projects. No build runs now.

Verdict: no concurrent change touches `containers/images/`. The deploys of today are finished and write to Artifact Registry only. Task 4 must repeat the quick check (`builds list --ongoing` and the prefix count) right before the delete.
