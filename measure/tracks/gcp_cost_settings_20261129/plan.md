# Plan — GCP cost settings (light card)

PM order 2026-11-29 20:10 (cost fix approved by the PM; Daniel asked for the Google Cloud cost picture).

Source: `/home/daniebo/Desktop/handoff/cloudflare-estimate-2026-11-29/report.md` sections 3.1, 3.2, 4.2 (read-only folder). About THB 6,655 of the THB 12,713 average month is settings waste.

Production config changes are approved for exactly items 1 to 4 below. Never delete a revision, image, bucket, or object. Never move traffic between revisions except as item 1 requires (it must not; tags only). Primary Advantage services go LAST in every order. Record the before state of every service touched under `evidence/` before any change, with a rollback command for each change.

**Card state: STOPPED after a failed www latency check. The www change was rolled back. Items 1.5 and 1.6 were not applied. The card is not closed.**

## Phase 1

- [x] 1.1 Inventory (before): every Cloud Run service in projects www-reading-advantage, reading-advantage, codecamp-advantage, primary-advantage (asia-southeast1). Revisions with tags, traffic percent, revision minScale, service-level min, CPU, memory, cpu-throttling. Evidence: `evidence/inventory.py`, `evidence/before.json`, and 16 `evidence/describe-before-*.json` files.
- [x] 1.2 Item 1, stale tags: accounts first, Primary Advantage last. Removed 66 tags from 0 %-traffic revisions; kept one newest previous tag per service for rollback. Traffic percents stayed the same. Evidence: `evidence/tag-removals.json`, `evidence/apply_tags.py`, `evidence/tag-removal-results.json`, `evidence/tag-rollback.sh`. The first verification compared all 0 % traffic entries and gave a false failure because removed tags remove their traffic entries; the corrected check compares nonzero traffic and passed. See `evidence/describe-after-tags-*.json`.
- [x] 1.3 Item 2, CD: preview revisions deploy with `--min-instances=0` in four cloudbuild files. gcloud 577 supports service-level `--min`. Set service-level min 1 on `accounts` and `sales-advantage`; traffic and template revision stayed the same. No deploy was triggered for the CD change. Evidence: commit `316ccaf24079a8726192ec69611db8b5b7c1fae5`, `evidence/describe-after-service-min-*.json`, `evidence/rollback-commands.md`.
- [ ] 1.4 Item 3, www: FAILED CHECK, ROLLED BACK. Before: 60 GETs to `https://www.reading-advantage.com/` gave p50 1.653 s, p95 8.052 s, all HTTP 307 (`evidence/latency-before.txt`). Memory evidence: 7-day p99 maximum 11.95 % of the 2 GiB limit (about 245 MiB), peak bucket upper bound 13 % (about 266 MiB), no overflow (`evidence/www-memory-7d-*.json`); this allows 512Mi. Applied `--cpu-throttling --cpu=1 --memory=512Mi --min=1`, which deployed `www-reading-advantage-00275-mkl` with 100 % traffic. After check: 14 requests, then request 15 failed with curl exit 55 (SSL EOF) and HTTP code 000 at 27.37 s (`evidence/latency-after.txt`). Per the PM rule, rolled back with `gcloud run services update-traffic www-reading-advantage --project www-reading-advantage --region asia-southeast1 --to-revisions=www-reading-advantage-00274-pp5=100`. Traffic is back on `www-reading-advantage-00274-pp5`; three follow-up GETs returned HTTP 307 within 2.13 s. Evidence: `evidence/describe-after-www-config.json`, `evidence/describe-after-www-rollback.json`.
- [ ] 1.5 Item 4, min 0 for `reading-advantage/codecamp-advantage` and `reading-advantage/accounting`: NOT APPLIED because the card stopped at task 1.4. Read-only checks were completed: scheduler jobs in `reading-advantage` (none target either service; `ta-*` jobs target legacy services on `app.reading-advantage.com`, `learning-service` and `finance-mlm-service`) and in `codecamp-advantage` (`codecamp-review-worker-tick` calls `https://codecamp.reading-advantage.com/api/internal/review-worker-tick` every 2 minutes with `--attempt-deadline=180s`); the GitHub webhook `POST /webhooks/github/pr` in `apps/codecamp-advantage/docs/github-app-setup.md`, with a 5-minute signature replay window in `packages/webhooks/src/github-client.ts`; the review-worker runbook in `apps/codecamp-advantage/docs/pr-review-e2e-runbook.md` (120 s tick deadline); the Accounting OIDC callback in `apps/accounting/app/api/auth/callback/route.ts` with a 300 s authorization-code TTL. No short timeout was found. The decision would be min 0 pending a cold request check. `codecamp-advantage/codecamp-advantage` was not touched.
- [ ] 1.6 After inventory, before/after table and expected monthly saving: NOT COMPLETED. The partial table and arithmetic below come from the applied changes only.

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

## Partial after state and expected saving

| Change | Before | After | Saving realized |
|---|---|---|---|
| Stale tag removal (accounts 6, sales 1, codecamp-project 1 tags with minScale=1) | 8 tagged idle revisions with minScale=1 | Tags removed; untagged non-serving revisions scale down | 8 × 720 h × USD 0.0189/h = USD 108.864/month = THB 3,697/month |
| Other stale tags (marketing 14, primary 17, storytime 28; reading codecamp 0) | minScale absent | Tags removed | USD 0 from minimum instances |
| CD preview min | 4 deploy files used `--min-instances=1` | `--min-instances=0`; service min 1 on accounts and sales | USD 13.608/month (THB 462) avoided per future preview idle instance; no current bill change |
| www config | 2 vCPU, 2Gi, instance-based, revision min 1 | New revision 00275-mkl created, then traffic rolled back to 00274-pp5 | USD 0 (rolled back) |
| accounting and reading codecamp min | revision min 1 | not changed | USD 0 (not applied) |

Price arithmetic uses report section 4.2 line 198: request-based idle CPU USD 0.0000035/s plus memory USD 0.0000035 per GiB per second. For 1 vCPU and 0.5 GiB: (0.0000035 + 0.5 × 0.0000035) × 3600 = USD 0.0189/hour. THB uses 33.956 per USD from the report.
