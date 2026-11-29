# Plan — GCP cost settings (light card)

PM order 2026-11-29 20:10 (cost fix approved by the PM; Daniel asked for the Google Cloud cost picture).

Source: `/home/daniebo/Desktop/handoff/cloudflare-estimate-2026-11-29/report.md` sections 3.1, 3.2, 4.2 (read-only folder). About THB 6,655 of the THB 12,713 average month is settings waste.

Production config changes are approved for exactly items 1 to 4 below. Never move traffic between revisions except as item 1 requires (it must not; tags only). Primary Advantage services go LAST in every order. Record the before state of every service touched under `evidence/` before any change, with a rollback command for each change.

## Resumption and deletion approval

Orchestrator decisions 2026-11-29 (Task aEE4V3pDNXpXYlJfdmhjWA): A, B, C, D, E and F, below.
Daniel's approval, verbatim: "Yes. Delete and fix settings". Deletions are final. Write every check into the card BEFORE the delete it guards. Stop on any doubt.

## Phase 1

- [x] 1.1 Inventory (before): every Cloud Run service in projects www-reading-advantage, reading-advantage, codecamp-advantage, primary-advantage (asia-southeast1). Revisions with tags, traffic percent, revision minScale, service-level min, CPU, memory, cpu-throttling. Evidence: `evidence/inventory.py`, `evidence/before.json`, and 16 `evidence/describe-before-*.json` files.
- [x] 1.2 Item 1, stale tags: accounts first, Primary Advantage last. Removed 66 tags from 0 %-traffic revisions; kept one newest previous tag per service for rollback. Traffic percents stayed the same. Evidence: `evidence/tag-removals.json`, `evidence/apply_tags.py`, `evidence/tag-removal-results.json`, `evidence/tag-rollback.sh`. The first verification compared all 0 % traffic entries and gave a false failure because removed tags remove their traffic entries; the corrected check compares nonzero traffic and passed. See `evidence/describe-after-tags-*.json`.
- [x] 1.3 Item 2, CD: preview revisions deploy with `--min-instances=0` in four cloudbuild files. gcloud 577 supports service-level `--min`. Set service-level min 1 on `accounts` and `sales-advantage`; traffic and template revision stayed the same. No deploy was triggered for the CD change. Evidence: commit `316ccaf24079a8726192ec69611db8b5b7c1fae5`, `evidence/describe-after-service-min-*.json`, `evidence/rollback-commands.md`.
- [x] 1.4 Item 3, www, retry under Decision B: RETRY FAILED THE GATE; LIVE UNCHANGED. First attempt failed: `evidence/latency-before.txt` p50 1.653 s, p95 8.052 s, all HTTP 307; after-check request 15 failed with curl exit 55 (SSL EOF, code 000 at 27.37 s), `evidence/latency-after.txt`. Rolled back to `www-reading-advantage-00274-pp5`; three follow-up GETs were HTTP 307 within 2.13 s. Memory evidence allows 512Mi: 7-day p99 maximum 11.95 % of 2 GiB (about 245 MiB), peak bucket upper bound 13 % (about 266 MiB), no overflow. Retry: new revision `www-reading-advantage-costfix` deployed with `--no-traffic --tag=costfix`, 1 vCPU, 512Mi, request CPU (`evidence/www-costfix-deploy.json`, `evidence/www-costfix-revision.json`). Warm GETs: 10 × HTTP 307 (`evidence/www-costfix-warm.txt`). Tag 60-GET check: p50 1.800 s, p95 **12.639 s**, 0 failures (`evidence/www-costfix-tag-latency.txt`). p95 ratio 12.639 / 8.052 = **1.57**, above the 1.5 gate. Traffic was not moved; the live 60-GET check was not run. Live revision remains `www-reading-advantage-00274-pp5` at 100 %. No www saving.
- [x] 1.5 Decision A: set min 0 on `reading-advantage/accounting` and `reading-advantage/codecamp-advantage`. `codecamp-advantage/codecamp-advantage` unchanged. `--min=0` alone removed the service annotation but left revision `minScale=1` and an idle instance after 15 minutes; new revisions `accounting-min0a` and `codecamp-advantage-min0c` with min 0 took 100 % traffic. Monitoring then showed no instance series for either revision. Cold requests: accounting HTTP 307 in 4.420 s, codecamp HTTP 307 in 1.658 s (`evidence/cold-requests.txt`). Correction before deletions: the first `--min-instances=0` attempts created `accounting-00014-qrq` and `codecamp-advantage-00019-lt4`; these are the real rollback targets. The stale tags `candidate` and `sso-candidate` were removed from the older revisions with `update-traffic --remove-tags`, with no traffic change (`evidence/predelete-*-after-tagfix.json`). Evidence: `evidence/min0-*.json`, `evidence/min0-status-before.txt`, `evidence/cold-requests.txt`, `evidence/rollback-commands.md`.
- [ ] 1.6 Decision C: delete every revision except the live revision and newest previous revision, per service in all four projects, Primary Advantage services last. Before each delete: confirm 0 % traffic and no tag with `gcloud run services describe`. Evidence: `evidence/predelete.json`, `evidence/delete-checks.jsonl`, `evidence/delete-results.jsonl`.
- [ ] 1.7 Decision D: legacy Container Registry bucket `gs://artifacts.reading-advantage.appspot.com`. Record kept-revision images, Cloud Build triggers and image targets, `rg -n "gcr\.io"` over the worktree, Cloud Run job images, and before size. Migrate any needed gcr.io image or keep only those paths. Then delete and record after. Evidence: `evidence/gcr-*.md`, `evidence/gcr-*.json`, `evidence/gcr-size-*.txt`.
- [ ] 1.8 Decision E: four `*_cloudbuild` source buckets. List and size them, delete objects, keep buckets, set a 30-day lifecycle rule. Evidence: `evidence/cloudbuild-buckets-*.md`, `evidence/lifecycle-*.json`.
- [ ] 1.9 Decision F: Artifact Registry cleanup policies, 10 newest versions per image plus every version used by a kept revision or job. Record dry run and policy per repo. Evidence: `evidence/ar-*.json`, `evidence/ar-policies/`.
- [ ] 1.10 Final close: before/after tables for settings and storage, deleted revision list, expected monthly saving with report prices, mark tasks `[x]`, close card, commit, rebase, push, merge in the main checkout, remove worktree and branch.

## Before inventory (task 1.1)

Full data: `evidence/before.json`. Summary (srvMin = service-level minimum; tmplMin = revision minimum on the serving template):

| Project / service | srvMin | tmplMin | CPU | Memory | Billing | Traffic and tags (before) |
|---|---|---|---|---|---|---|
| www-reading-advantage/www-reading-advantage | none | 1 | 2 | 2Gi | instance | 100 % 00274-pp5, tag www-review-fr05 |
| reading-advantage/accounts | none | 1 | 1000m | 512Mi | request | 100 % 00021-qox; 7 stale tags at 0 % |
| reading-advantage/accounting | none | 1 | 1000m | 512Mi | request | 100 % 00017-qov, tag candidate |
| reading-advantage/sales-advantage | none | 1 | 1000m | 512Mi | request | 100 % 00019-zir; 2 stale tags at 0 % |
| reading-advantage/codecamp-advantage | none | 1 | 1000m | 512Mi | request | 100 % 00010-ts6; 1 stale tag at 0 % |
| reading-advantage/marketing | none | none | 1000m | 512Mi | request | 100 % 00030-siz; 15 stale tags at 0 % |
| reading-advantage/admin-console, finance-mlm-service, identity-service, learning-service, reading-advantage-web, student-liff, tutor-pwa | none | none | 1 | 512Mi / 1Gi | request | 100 %, no tags |
| codecamp-advantage/codecamp-advantage | none | 1 | 1000m | 512Mi | request | 100 % 00031-yip; 2 stale tags at 0 % |
| primary-advantage/primary-advantage-app | none | none | 1000m | 512Mi | request | 100 % 00141-q2d; 18 stale tags at 0 % |
| primary-advantage/storytime-app | none | none | 1 | 512Mi | request | 100 % 00048-xel; 29 stale tags at 0 % |

## Settings after applied changes (updated at close)

| Change | Before | After | Saving realized |
|---|---|---|---|
| Stale tag removal (accounts 6, sales 1, codecamp-project 1 tags with minScale=1) | 8 tagged idle revisions with minScale=1 | Tags removed; untagged non-serving revisions scale down | 8 × 720 h × USD 0.0189/h = USD 108.864/month = THB 3,697/month |
| Other stale tags (marketing 14, primary 17, storytime 28; reading codecamp 0) | minScale absent | Tags removed | USD 0 from minimum instances |
| CD preview min | 4 deploy files used `--min-instances=1` | `--min-instances=0`; service min 1 on accounts and sales | USD 13.608/month (THB 462) avoided per future preview idle instance; no current bill change |
| www config | 2 vCPU, 2Gi, instance-based, revision min 1 | Pending Decision B retry | Pending |
| accounting and reading codecamp min | revision min 1 | Pending Decision A | Pending |

Price arithmetic uses report section 4.2 line 198: request-based idle CPU USD 0.0000035/s plus memory USD 0.0000035 per GiB per second. For 1 vCPU and 0.5 GiB: (0.0000035 + 0.5 × 0.0000035) × 3600 = USD 0.0189/hour. THB uses 33.956 per USD from the report.
