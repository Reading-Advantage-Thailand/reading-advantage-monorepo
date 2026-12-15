# Disable list — old keys, with the command for each (PM runs)

Never delete a key. Deletion is Daniel's gate: only `disable` below.
The GitHub secret `GCP_SERVICE_ACCOUNT` is unbound until the PM matches its
key id (inventory.md command 4.6); it is not in this table. Rotation of
carriers and replacements lives in `rotation-steps.md`; this file only
disables keys whose precondition has passed.

Order: proven-unused keys first (they can go now), then used keys (only
after their replacement step passes). One key at a time; run the check
after each disable before the next.

## Proven unused — disable after the auth-activity check

Auth-activity check (read-only; empty output means no use in 90 days),
with `<KEY_ID>` filled per row:

`gcloud logging read 'protoPayload.authenticationInfo.serviceAccountKeyName:"<KEY_ID>"' --project=reading-advantage --freshness=90d --limit=10 --format='value(timestamp)'`

| Service account | Key id | Created | Status | Precondition |
| --- | --- | --- | --- | --- |
| `tts-api@reading-advantage.iam.gserviceaccount.com` | `f6bf8ae0ee3dd8ab2f4714a0236f10f0e4c57453` | 2024-06-16 | proven unused; disabled 2026-12-08 10:09-10:11Z (`f6bf8ae0`) | auth-activity check above, empty |
| `admin-google-classroom@reading-advantage.iam.gserviceaccount.com` | `0086052bf87c364984b0c51c2fc87501c58c6d27` | 2025-02-14 | proven unused; disabled 2026-12-08 10:09-10:11Z (`0086052b`) | auth-activity check above, empty |
| `cloudsql-proxy@reading-advantage.iam.gserviceaccount.com` | `845259644e934944719d5a417de84ef7c5a55d59` | 2025-06-24 | disabled 2026-12-15 17:31Z | Audit logs show `cloudsql.instances.connect` with it on 2026-11-02 (2 calls) and 2026-11-11 (3 calls) from `223.24.x.x` |
| `cloudsql-proxy@reading-advantage.iam.gserviceaccount.com` | `2a0eff2e014b9495a4acf09dbee29180e6b92e3f` | 2026-05-26 | proven unused; disabled 2026-12-08 10:09-10:11Z (`2a0eff2e`) | auth-activity check above, empty |

Disable commands (one per row, same order):

`gcloud iam service-accounts keys disable f6bf8ae0ee3dd8ab2f4714a0236f10f0e4c57453 --iam-account=tts-api@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

`gcloud iam service-accounts keys disable 0086052bf87c364984b0c51c2fc87501c58c6d27 --iam-account=admin-google-classroom@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

RAN (2026-12-15 17:31Z, 00:31 ICT): `gcloud iam service-accounts keys disable 845259644e934944719d5a417de84ef7c5a55d59 --iam-account=cloudsql-proxy@reading-advantage.iam.gserviceaccount.com --project=reading-advantage` (disabled=True; not deleted)

`gcloud iam service-accounts keys disable 2a0eff2e014b9495a4acf09dbee29180e6b92e3f --iam-account=cloudsql-proxy@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

## Used — disable only after the replacement step passes

| Service account | Key id | Created | Status | Precondition |
| --- | --- | --- | --- | --- |
| `firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com` | `b5697727e9b3b3e0f00660298fd23c6121aa766b` | 2023-12-08 | used by `reading-advantage-web` (carried, code-unused); disabled 2026-12-08 10:09-10:11Z (`b5697727`) | rotation-steps §1.2 passes (env dropped, new revision smoked) |
| `firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com` | `20849c5f6f03c3cc4d0e030d24c4c81552be8162` | 2024-10-02 | used by `reading-advantage-web` (carried, code-unused); disabled 2026-12-08 10:09-10:11Z (`20849c5f`) | rotation-steps §1.2 passes |
| `firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com` | `4ecab2b12fd2dcb87317d58f71e307bb81df0fb7` | 2024-11-07 | used by `reading-advantage-web` (carried, code-unused); disabled 2026-12-08 10:09-10:11Z (`4ecab2b1`) | rotation-steps §1.2 passes |
| `firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com` | `2c2815af536ae4e0da846a6fec4353865ea61533` | 2025-02-07 | used by `reading-advantage-web` (carried, code-unused); disabled 2026-12-08 10:09-10:11Z (`2c2815af`) | rotation-steps §1.2 passes |
| `firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com` | `8faf734bb18f25e18bf01264c8008e52149d807a` | 2025-05-06 | used by `reading-advantage-web` (carried, code-unused); disabled 2026-12-08 10:09-10:11Z (`8faf734b`) | rotation-steps §1.2 passes |
| `database@reading-advantage.iam.gserviceaccount.com` | `c5eb30918249a792300af429d9a4f3a9d5612675` | 2025-05-06 | used by `reading-advantage-web` (`utils/storage.ts`); disabled 2026-12-08 10:09-10:11Z (`c5eb3091`) | rotation-steps §1.4 passes (ADC or fresh key, new revision smoked) |
| `vertex-ai@reading-advantage.iam.gserviceaccount.com` | `612cb512e57af93a32f0d5af69174b90de18ead8` | 2024-12-24 | used by `reading-advantage-web` (AI paths); disabled 2026-12-08 10:09-10:11Z (`612cb512`) | rotation-steps §1.1 passes (ADC on the runtime service account, new revision smoked) |

Disable commands (one per row, same order, only after each precondition):

`gcloud iam service-accounts keys disable b5697727e9b3b3e0f00660298fd23c6121aa766b --iam-account=firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

`gcloud iam service-accounts keys disable 20849c5f6f03c3cc4d0e030d24c4c81552be8162 --iam-account=firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

`gcloud iam service-accounts keys disable 4ecab2b12fd2dcb87317d58f71e307bb81df0fb7 --iam-account=firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

`gcloud iam service-accounts keys disable 2c2815af536ae4e0da846a6fec4353865ea61533 --iam-account=firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

`gcloud iam service-accounts keys disable 8faf734bb18f25e18bf01264c8008e52149d807a --iam-account=firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

`gcloud iam service-accounts keys disable c5eb30918249a792300af429d9a4f3a9d5612675 --iam-account=database@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

`gcloud iam service-accounts keys disable 612cb512e57af93a32f0d5af69174b90de18ead8 --iam-account=vertex-ai@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

## Check after each disable

With `<EMAIL>` filled per row:

`gcloud iam service-accounts keys list --iam-account=<EMAIL> --project=reading-advantage --managed-by=user --format='table(name.basename(),disabled,validAfterTime)'`

The disabled key must show `disabled: True`. Already-disabled keys
(`1641d0b4fc12956ea3529d7983981c35c971b92b`,
`027dd975e3d283196884a850a6cc418823d26160`) are untouched.
