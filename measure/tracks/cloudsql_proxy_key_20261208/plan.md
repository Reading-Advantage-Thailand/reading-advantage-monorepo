# Plan — Cloud SQL proxy key

Source: Track credential_rotation_20261206 task 1.7 moved to this card.

Why: The cloudsql-proxy service-account key `845259644e93` (created 2025-06-24) is still enabled. Audit logs show `cloudsql.instances.connect` with it on 2026-11-02 (2 calls) and 2026-11-11 (3 calls). Caller IPs are `223.24.x.x`, a Thai mobile network. A person's own Cloud SQL proxy uses it.

Rules: The PM runs every cloud step. No key is deleted. No secret value is written. Do not write a person's name.

Gates: Light card. No code change is in this card.

## Phase 1

- [~] 1.1 Find who uses the key. The PM reads the audit log with the read-only commands in `commands.md` (sheet written 2026-12-09); the PM returns names, counts, and IP prefixes only.
- [ ] 1.2 Move that person to their own gcloud identity. Use the person's own IAM user with the Cloud SQL Client role. Or use an agreed alternative.
- [ ] 1.3 The PM disables the key. Use the command in measure/archive/credential_rotation_20261206/disable-list.md. Check `disabled=True`.
- [ ] 1.4 Record the result. Then close the card.
