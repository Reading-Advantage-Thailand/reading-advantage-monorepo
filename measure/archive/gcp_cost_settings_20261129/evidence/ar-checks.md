# Decision F checks — Artifact Registry cleanup policies

Ten DOCKER repositories in four projects. Sizes from `gcloud artifacts repositories list --format='value(name,format,sizeBytes)'`, before policy (MB as reported by gcloud):

| Project / repository | MB before |
|---|---:|
| www-reading-advantage/web | 50,296.563 |
| reading-advantage/accounting | 389.286 |
| reading-advantage/accounts | 429.467 |
| reading-advantage/codecamp | 729.046 |
| reading-advantage/marketing | 10,665.349 |
| reading-advantage/sales-advantage | 5,410.240 |
| reading-advantage/tutor-advantage | 11,437.086 |
| reading-advantage/web | 7,278.777 |
| codecamp-advantage/codecamp | 2,408.171 |
| primary-advantage/primary-advantage-repo | 7,879.134 |

Policy file: `ar-policy.json`. The API schema (`artifactregistry.v1` discovery document) has a `mostRecentVersions` condition only with a KEEP action. The policy therefore has three entries:

1. KEEP versions whose `versionNamePrefixes` match the 29 digest prefixes used by the 32 kept revisions and 5 Cloud Run jobs (`gcr-kept-images.json`, `gcr-jobs.json`). Prefixes are `sha256:` plus 40 hex digits, under the API 64-character limit.
2. KEEP the 10 most recent versions in each package (`mostRecentVersions.keepCount=10`).
3. DELETE all other versions (`tagState: ANY`).

Dry run: `gcloud artifacts repositories set-cleanup-policies <repo> --project <p> --location asia-southeast1 --policy=ar-policy.json --dry-run --format=json`. All ten dry runs exited 0 and echoed the three policies. Outputs: `ar-dryruns/*.json`. The dry run does not list the versions selected for deletion. Cleanup runs asynchronously after the policy is set, so no immediate size change is expected.
