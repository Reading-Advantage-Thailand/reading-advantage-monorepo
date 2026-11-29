# Decision E checks — `_cloudbuild` source buckets

Listed with `gcloud storage ls --project <project> | grep _cloudbuild` in all four projects. Exactly four buckets matched. Sizes from `gcloud storage du -s`, before deletion (`cloudbuild-buckets-size-before.txt`):

| Bucket | Bytes before |
|---|---:|
| gs://www-reading-advantage_cloudbuild | 111,845,290,789 |
| gs://reading-advantage_cloudbuild | 87,274,058,247 |
| gs://codecamp-advantage_cloudbuild | 17,094,237,807 |
| gs://primary-advantage_cloudbuild | 38,030,309,493 |

These are Cloud Build source upload buckets. The plan deletes objects only and keeps each bucket. A 30-day lifecycle rule follows in `lifecycle-30d.json`. The buckets are kept, so a new build can upload again. No gcr.io container image or kept revision points at these buckets; the kept-revision image check is in `gcr-kept-images.json`.
