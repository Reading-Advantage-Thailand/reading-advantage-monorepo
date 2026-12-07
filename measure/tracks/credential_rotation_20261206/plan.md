# Plan — Credential rotation after an owner left

Why: a former contractor who left about six months ago was an Owner of the reading-advantage project until 2026-12-05; the PM removed the access at 05:55; he could still hold copies of keys and passwords made while he was on the team.

Rules: The PM runs every gcloud command. No key is deleted: deletion is a Daniel gate. No secret value goes into the repository, a log or a report.

Gates: Light code gates: one Red, one Green, one review pass for any code change; documents need one review pass.

## Phase 1

- [x] 1.1 Inventory: for each service-account key made before 2025-07 that is still enabled — tts-api (2024-06-16); firebase-adminsdk-anp0u (2023-12-08, 2024-10-02, 2024-11-07, 2025-02-07, 2025-05-06); database (2025-05-06); admin-google-classroom (2025-02-14); vertex-ai (2024-12-24); cloudsql-proxy (2025-06-24) — find where it is used (code, Secret Manager, CI secrets, Cloud Run env), by name only. Evidence: inventory.md (names only); listing complete except the OAuth client secret date (PM reads it in the console on Sunday) [commit: 92df39e1a]
- [~] 1.2 Replace each used key with a new key or with keyless auth (the run service account); code changes under light code gates. Progress: analysis in inventory.md; code changes (if any) go under light gates; the PM runs the cloud steps. Note (PM 2026-12-05 11:40): the listing binds the `database@` key `c5eb30918249` to `ra-web-service-account-key` (used by `utils/storage.ts`); the `vertex-ai` and `firebase-adminsdk` carriers hold bare private keys bound by the `VERTEX_CLIENT_EMAIL` and `FIREBASE_CLIENT_EMAIL` env names; `tts-api`, `admin-google-classroom`, and `cloudsql-proxy` keys are unbound. The ADC plan stands.
- [x] 1.2a Vertex client uses ADC when the key variables are unset (code under light gates). Evidence (Red): `CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="google-vertex-adc"` on af36685d8 → 4 failed / 3 passed (7 total); the 4 ADC rows fail because `createVertex` receives `{client_email, private_key: ""}` instead of no `credentials` object; key-pair, project/location, and no-leak rows pass as characterization. Evidence (Green): `apps/reading-advantage/utils/google.ts` passes `googleAuthOptions` only when `VERTEX_CLIENT_EMAIL` and `VERTEX_PRIVATE_KEY` both hold a value; the same command exits 0 with 7 passed / 0 failed (7 total). Implementation commit b18c737ba. [commit: b18c737ba]
- [x] 1.3 Hand the PM the list of old keys to disable, with the command for each. Evidence: disable-list.md (key ids and commands; the PM runs them) [commit: cca9c6ed6]
- [x] 1.4 Cloud SQL cloud-sql passwords: postgres, admin-reading-advantage, reading-advantage-production, primary-production: write the rotation steps (new password into Secret Manager, service update, check) for the PM to run. Evidence: rotation-steps.md blocks 2.1 and 2.2 and the Held items (steps written; the PM runs them) [commit: 0b4473c13]
- [ ] 1.5 OAuth client 1090865515742-6cpc... in reading-advantage: check whether its client secret predates 2025-07; if yes, plan a new secret.
- [ ] 1.6 Done check: every listed key disabled or proven unused, the four passwords rotated, and the services pass their health checks.
- [x] Rotate the API-key and app secrets created before 2025-07 (PM 2026-12-05 11:40); steps in rotation-steps.md. Evidence: inventory.md and rotation-steps.md (documents written; the PM runs the steps) [commit: f1c098e33]
- [x] Scope widened 2026-12-05 (orchestrator default, PM may reverse): every secret and user-managed key that existed on 2026-12-05 05:55. Evidence: inventory.md and rotation-steps.md (documents written; the PM runs the steps) [commit: 92014c7b1]
- [x] Postgres block and primary-advantage secrets (PM 2026-12-05 13:40): consumers bound, block 2.1, section 7 in both docs. Evidence: inventory.md and rotation-steps.md (documents written; the PM runs the steps) [commit: bd504efc3]
- [x] Held: the two encryption keys rotate last, after their re-encryption path is known (orchestrator default 2026-12-05). Evidence: inventory.md and rotation-steps.md (documents written; the PM runs the steps) [commit: e17a462f8]
