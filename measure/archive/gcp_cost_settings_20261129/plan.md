# Plan — GCP cost settings (light card)

PM order 2026-11-29 20:10 (cost fix approved by the PM; Daniel asked for the Google Cloud cost picture).

Source: `/home/daniebo/Desktop/handoff/cloudflare-estimate-2026-11-29/report.md` sections 3.1, 3.2, 4.2 (read-only folder). About THB 6,655 of the THB 12,713 average month is settings waste.

Production config changes were approved for items 1 to 4. Primary Advantage services went LAST in every change order. Before state of every touched service is in `evidence/describe-before-*.json`. Rollback commands are in `evidence/rollback-commands.md`.

## Resumption and deletion approval

Orchestrator decisions 2026-11-29 (Task aEE4V3pDNXpXYlJfdmhjWA): A, B, C, D, E and F.
Daniel's approval, verbatim: "Yes. Delete and fix settings". Every guarded check was written to the card before its delete.

## Phase 1

- [x] 1.1 Before inventory: 16 services in four projects. Evidence: `evidence/before.json`, `evidence/inventory.py`, 16 `evidence/describe-before-*.json`.
- [x] 1.2 Item 1, stale tags: accounts first, Primary Advantage last. Removed 66 tags from 0 %-traffic revisions; one newest previous tag kept per service. Traffic unchanged. Evidence: `evidence/tag-removals.json`, `evidence/tag-removal-results.json`, `evidence/tag-rollback.sh`.
- [x] 1.3 Item 2, CD: four cloudbuild files deploy previews with `--min-instances=0`. Service-level min 1 set on accounts and sales. Commit `316ccaf24079a8726192ec69611db8b5b7c1fae5`. Evidence: `evidence/describe-after-service-min-*.json`.
- [x] 1.4 Item 3, www: both attempts recorded. First attempt deployed `00275-mkl`, then hit a curl SSL EOF on request 15 and was rolled back. Decision B retry deployed tagged `www-reading-advantage-costfix`, warmed with 10 HTTP 307 GETs, then 60 GETs on the tag URL: p50 1.800 s, p95 12.639 s, 0 failures. Baseline live p95 was 8.052 s; ratio 1.57 is above the 1.5 gate. No traffic move; live remains `www-reading-advantage-00274-pp5`. Evidence: `evidence/latency-before.txt`, `evidence/latency-after.txt`, `evidence/www-costfix-tag-latency.txt`, `evidence/www-costfix-warm.txt`.
- [x] 1.5 Decision A: accounting and reading/codecamp now serve revisions with min 0 (`accounting-min0a`, `codecamp-advantage-min0c`). Earlier attempt revisions `accounting-00014-qrq` and `codecamp-advantage-00019-lt4` are the rollback targets; stale tags removed. Cold requests after scale-to-zero: HTTP 307 in 4.420 s and 1.658 s. `codecamp-advantage/codecamp-advantage` untouched. Evidence: `evidence/cold-requests.txt`, `evidence/min0-*.json`.
- [x] 1.6 Decision C: 1,807 revisions deleted, 0 failures. Every service now has exactly two revisions: live and newest previous. Checks written before deletes in `evidence/delete-checks.jsonl`; results in `evidence/delete-results.jsonl`; final state in `evidence/after.json`.
- [x] 1.7 Decision D: KEEP the legacy GCR bucket; no deletion. Orchestrator decision 2026-11-30: checks found about 55.7 GB of publicly served content outside `containers/`, sample HTTP 200; whole-bucket deletion would break live content. All image, trigger, job and repo checks passed. A separate containers-only proposal needs a scoped check and a new Daniel deletion approval; no current cloud work or wait. Evidence: `evidence/gcr-checks.md`, `evidence/gcr-prefix-sizes.txt`, `evidence/gcr-kept-images.json`, `evidence/gcr-triggers-*.json`, `evidence/gcr-jobs.json`, `evidence/gcr-repo-matches.txt`.
- [x] 1.8 Decision E: four `_cloudbuild` buckets emptied and kept; 30-day delete lifecycle set on all four. Evidence: `evidence/cloudbuild-buckets-checks.md`, `evidence/cloudbuild-buckets-after.md`, `evidence/lifecycle-30d.json`.
- [x] 1.9 Decision F: cleanup policies applied to all ten Artifact Registry repos: keep versions used by kept revisions and jobs, keep 10 newest per package, delete the rest. Dry runs recorded before apply; cleanup is asynchronous. Evidence: `evidence/ar-checks.md`, `evidence/ar-policy.json`, `evidence/ar-dryruns/`, `evidence/ar-policy-verify.txt`, `evidence/ar-sizes-after.txt`.
- [x] 1.10 Final tables, close and push: before/after tables and arithmetic below. Evidence commit `de8c7c8dd`; close commit `be7a116b2`; registry line in `measure/tracks.md`.

## Settings before and after (serving state)

`srvMin` is the service-level minimum, `revMin` the serving revision minimum. "Billing" is instance (instance-based CPU) or request (request-based CPU).

| Project / service | Before min / CPU / memory / billing | After min / CPU / memory / billing |
|---|---|---|
| www-reading-advantage/www-reading-advantage | revMin 1 / 2 vCPU / 2Gi / instance | **serving unchanged**: revMin 1 / 2 vCPU / 2Gi / instance. A 1 vCPU, 512Mi, request-CPU revision exists as `costfix` with 0 % traffic only |
| reading-advantage/accounting | revMin 1 / 1 vCPU / 512Mi / request | revMin 0 / 1 vCPU / 512Mi / request |
| reading-advantage/accounts | revMin 1 / 1 vCPU / 512Mi / request | srvMin 1, revMin 1 / 1 vCPU / 512Mi / request |
| reading-advantage/admin-console | 0 / 1 vCPU / 512Mi / request | unchanged |
| reading-advantage/codecamp-advantage | revMin 1 / 1 vCPU / 512Mi / request | revMin 0 / 1 vCPU / 512Mi / request |
| reading-advantage/finance-mlm-service | 0 / 1 vCPU / 512Mi / request | unchanged |
| reading-advantage/identity-service | 0 / 1 vCPU / 512Mi / request | unchanged |
| reading-advantage/learning-service | 0 / 1 vCPU / 512Mi / request | unchanged |
| reading-advantage/marketing | 0 / 1 vCPU / 512Mi / request | unchanged |
| reading-advantage/reading-advantage-web | 0 / 1 vCPU / 1Gi / request | unchanged |
| reading-advantage/sales-advantage | revMin 1 / 1 vCPU / 512Mi / request | srvMin 1, revMin 1 / 1 vCPU / 512Mi / request |
| reading-advantage/student-liff | 0 / 1 vCPU / 512Mi / request | unchanged |
| reading-advantage/tutor-pwa | 0 / 1 vCPU / 512Mi / request | unchanged |
| codecamp-advantage/codecamp-advantage | revMin 1 / 1 vCPU / 512Mi / request | unchanged |
| primary-advantage/primary-advantage-app | 0 / 1 vCPU / 512Mi / request | unchanged |
| primary-advantage/storytime-app | 0 / 1 vCPU / 512Mi / request | unchanged |

## Deleted revisions per service (live + newest previous kept)

| Project / service | Deleted | Kept rollback target |
|---|---:|---|
| www-reading-advantage/www-reading-advantage | 274 | www-reading-advantage-costfix |
| reading-advantage/accounting | 13 | accounting-00014-qrq |
| reading-advantage/accounts | 17 | accounts-00020-kab |
| reading-advantage/admin-console | 54 | admin-console-00055-c2n |
| reading-advantage/codecamp-advantage | 18 | codecamp-advantage-00019-lt4 |
| reading-advantage/finance-mlm-service | 67 | finance-mlm-service-00068-2ff |
| reading-advantage/identity-service | 64 | identity-service-00065-wr8 |
| reading-advantage/learning-service | 89 | learning-service-00090-nbj |
| reading-advantage/marketing | 20 | marketing-00027-wit |
| reading-advantage/reading-advantage-web | 792 | reading-advantage-web-00793-qfr |
| reading-advantage/sales-advantage | 13 | sales-advantage-00018-giv |
| reading-advantage/student-liff | 87 | student-liff-00088-6sk |
| reading-advantage/tutor-pwa | 92 | tutor-pwa-00093-54w |
| codecamp-advantage/codecamp-advantage | 26 | codecamp-advantage-00033-zum |
| primary-advantage/primary-advantage-app | 144 | primary-advantage-app-00155-xah |
| primary-advantage/storytime-app | 37 | storytime-app-00045-jeg |
| **Total** | **1,807** | |

## Storage before and after

| Item | Before | After | Change |
|---|---:|---:|---|
| www-reading-advantage_cloudbuild | 111,845,290,789 B | 0 | objects deleted, bucket kept, 30-day lifecycle |
| reading-advantage_cloudbuild | 87,274,058,247 B | 0 | objects deleted, bucket kept, 30-day lifecycle |
| codecamp-advantage_cloudbuild | 17,094,237,807 B | 0 | objects deleted, bucket kept, 30-day lifecycle |
| primary-advantage_cloudbuild | 38,030,309,493 B | 0 | objects deleted, bucket kept, 30-day lifecycle |
| artifacts.reading-advantage.appspot.com | 400,772,883,583 B | unchanged | delete blocked on live content |
| 10 Artifact Registry repos | about 95 GiB | about 95 GiB at policy apply | cleanup asynchronous; no immediate change |

## Expected monthly saving (report prices)

Report section 4.2 line 198: request-based idle CPU USD 0.0000035/s plus memory USD 0.0000035 per GiB per second. For 1 vCPU and 0.5 GiB: `(0.0000035 + 0.5 × 0.0000035) × 3600 = USD 0.0189/hour`. THB at 33.956 per USD.

| Item | Arithmetic | USD/month | THB/month |
|---|---|---:|---:|
| Stale tags on 8 minScale-1 revisions | 8 × 720 h × 0.0189 | 108.864 | 3,697 |
| Min 0 on accounting and reading codecamp | 2 × 720 h × 0.0189 | 27.216 | 924 |
| Four `_cloudbuild` buckets | 236.78 GiB × USD 0.026/GiB (report section 3.4) | 6.16 | 209 |
| Legacy GCR bucket | blocked, 0 deleted | 0 | 0 |
| www | gate failed, live unchanged | 0 | 0 |
| Artifact Registry cleanup | async, size unchanged at close | 0 now | 0 now |
| **Realized total** | | **142.24** | **4,830** |

Prospective: CD preview min 0 avoids `720 × 0.0189 = USD 13.608` (THB 462) per future tagged preview instance. If the PM approves deleting only the legacy `containers/`, that prefix is 321.22 GiB × USD 0.026 = USD 8.35 (THB 284) per month. The report's THB 6,655 target is not reached because www stayed on the old config and the legacy bucket stayed in place.
