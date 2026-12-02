# Decision D checks — legacy bucket NOT deleted

Bucket: `gs://artifacts.reading-advantage.appspot.com`. Before size: 400,772,883,583 bytes (`gcr-size-before.txt`).

## Checks (all read-only, recorded before any deletion)

1. Images of all 32 kept revisions (live + newest previous, 16 services): `gcr-kept-images.json`. Zero images use `gcr.io`. All use Artifact Registry or a public registry.
2. Cloud Build triggers: `gcr-triggers-*.json`. Counts: www 1, reading 2, codecamp 0, primary 1. The `gcr.io` strings are builder images such as `gcr.io/cloud-builders/gcloud` in build steps, not images stored in this project bucket. No trigger substitution names the legacy bucket.
3. `rg -n --hidden -g '!.git/**' 'gcr\.io' .`: 98 matches in `gcr-repo-matches.txt`. All are builder images in cloudbuild files, tests, docs, and archived plans. No app container image points at the project legacy path.
4. Cloud Run jobs: `gcr-jobs.json`. Five jobs: one uses `postgres:16-alpine`, four use Artifact Registry images. None uses a legacy gcr.io project image.
5. Top-level prefixes: `gcr-prefixes.txt` and `gcr-prefix-sizes.txt`. The bucket is not only Container Registry data:

| Prefix | Bytes |
|---|---:|
| containers | 344,903,621,039 |
| images | 33,707,088,381 |
| tts | 17,945,550,744 |
| audios-words | 1,715,149,248 |
| article-images | 1,535,415,810 |
| audios | 908,766,432 |
| test-audios | 56,892,136 |
| training-data | 339,793 |

6. Live content check: `https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/images/i4iNzw6AArWrTOU0SE6f.png` returned HTTP 200 with 1,662,704 bytes. The repo holds 55 references to this bucket in app docs, audit reports, and archived specs (for example `apps/www-reading-advantage/docs/pr/supporting-docs/Example RA article content.json`). Legacy reading code constructs image and audio URLs directly against this bucket.

## Decision

STOP on doubt. The image checks pass, but a whole-bucket delete would remove about 55.7 GB of publicly served article images and audio. No deletion was performed. Needed decision: delete only `gs://artifacts.reading-advantage.appspot.com/containers/` (about 344.9 GB, the legacy Container Registry data) and keep the content prefixes, or leave the bucket untouched.
