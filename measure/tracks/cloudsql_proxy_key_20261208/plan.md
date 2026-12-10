# Plan — Cloud SQL proxy key

Source: Track credential_rotation_20261206 task 1.7 moved to this card.

Why: The cloudsql-proxy service-account key `845259644e93` (created 2025-06-24) is still enabled. Audit logs show `cloudsql.instances.connect` with it on 2026-11-02 (2 calls) and 2026-11-11 (3 calls). Caller IPs are `223.24.x.x`, a Thai mobile network. A person's own Cloud SQL proxy uses it.

Rules: The PM runs every cloud step. No key is deleted. No secret value is written. Do not write a person's name.

Gates: Light card. No code change is in this card.

## Phase 1

- [x] 1.1 Find who uses the key. The PM read the audit log on 2026-12-09 10:40 (90 days, read-only, sheets A and B). `9e07cfb`
  - The log has 16 days of `cloudsql.instances.connect` calls to `reading-advantage:cloud-sql` from two Thai mobile prefixes and a VPN range. The PM reads this as daytime desk use by one person's laptop proxy, not a script.
- [x] 1.1b Ask the owner's team who ran a Cloud SQL proxy on those days (mostly 2026-09-10 to 2026-11-11, daytime, from Thai mobile networks, one laptop proxy). Closed: asked in the PM reports 2026-12-08 to 2026-12-10; no owner named yet. Evidence: the PM reports of 2026-12-08, 2026-12-09 and 2026-12-10, and the dated default in task 1.1c.
  - Default (orchestrator 2026-12-09; the PM may reverse): If the owner's team names nobody by 2026-12-16, the PM disables key `845259644e93` with the command in `measure/archive/credential_rotation_20261206/disable-list.md` and checks `disabled=True`. The key is the last enabled key made before 2025-07 after the rotation. A disabled key is not deleted. The key was used by a laptop proxy on Thai mobile networks, with calls on 16 days from 2026-09-10 to 2026-11-11. A person who loses access reports it. Rollback: the PM runs `gcloud iam service-accounts keys enable 845259644e934944719d5a417de84ef7c5a55d59 --iam-account=cloudsql-proxy@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`. The PM runs every cloud step. This line orders no action before 2026-12-16.
- [b] 1.1c Dated task, due 2026-12-16: if no owner is named, disable key 845259644e934944719d5a417de84ef7c5a55d59 (never delete); record the result. The PM runs the cloud step with the command in measure/archive/credential_rotation_20261206/disable-list.md and checks disabled=True; rollback is in the sub-line of 1.1b. Dated wait: no step before 2026-12-16. deferred:date 2026-12-16 Task 1.1c
- [ ] 1.2 Move that person to their own gcloud identity. Use the person's own IAM user with the Cloud SQL Client role. Or use an agreed alternative.
- [ ] 1.3 The PM disables the key. Use the command in measure/archive/credential_rotation_20261206/disable-list.md. Check `disabled=True`.
- [ ] 1.4 Record the result. Then close the card.
