# Decision E result

Objects deleted with `gcloud storage rm -r "gs://<bucket>/**"` on 2026-11-29. Buckets kept.

| Bucket | Bytes before | Bytes after | Lifecycle |
|---|---:|---:|---|
| gs://www-reading-advantage_cloudbuild | 111,845,290,789 | 0 | Delete at age 30 days |
| gs://reading-advantage_cloudbuild | 87,274,058,247 | 0 | Delete at age 30 days |
| gs://codecamp-advantage_cloudbuild | 17,094,237,807 | 0 | Delete at age 30 days |
| gs://primary-advantage_cloudbuild | 38,030,309,493 | 0 | Delete at age 30 days |

Lifecycle rules verified with `gcloud storage buckets describe gs://<bucket> --format='json(lifecycle_config)'`. All four return `{"rule":[{"action":{"type":"Delete"},"condition":{"age":30}}]}`. The rule file is `lifecycle-30d.json`.
