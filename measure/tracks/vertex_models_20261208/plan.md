# Plan — Vertex models

PM outcome: reading-live-ai, rank 1. Track credential_rotation_20261206 is in the same outcome.

Why: Translate returns 500 in production. Wordlist returns 500 in production. Every googleModel caller (9 files) returns 500 in production. Gemini 2.0 model names are retired.

Rules: The PM runs every cloud step. Tests use fakes. Each role uses its own ra-quota pick route with independent families. Start nothing before 15:00 ICT 2026-12-08.

Gates: Light gates. One Red stage. One Green stage. One Review A pass.

## Phase 1

- [ ] 1.1 Find every retired Gemini name in apps/reading-advantage (gemini-2.0-flash-001, gemini-2.0-flash-lite, gemini-2.0-flash-thinking-exp-01-21, any other) and the 9 googleModel callers. List file and line.
- [ ] 1.2 PM step: the PM checks each replacement name with a real Vertex list or call in us-central1. The PM gives the served names. Record the names.
- [ ] 1.3 Red then Green (light gates): replace the names in apps/reading-advantage/utils/google.ts and other files. Keep each caller's behaviour. Tests use fakes and assert the new names.
- [ ] 1.4 One Review A pass (a different family from Red and Green). PR with the change and tests. Merge.
- [ ] 1.5 Make measure/tracks/reading_phase_1_20261127/release-4-commands.md from release-3-commands.md: build from the new merge commit. Fix the storage pre-check to "gcloud storage ls" run by the PM.
- [ ] 1.6 PM runs release 4. The tag-URL proof of translate plus wordlist upload must pass before the traffic move and the key disables. Then close credential_rotation_20261206 task 1.5a and 1.6.
