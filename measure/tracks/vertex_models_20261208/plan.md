# Plan — Vertex models

PM outcome: reading-live-ai, rank 1. Track credential_rotation_20261206 is in the same outcome.

Why: Translate returns 500 in production. Wordlist returns 500 in production. Every googleModel caller (9 files) returns 500 in production. Gemini 2.0 model names are retired.

Rules: The PM runs every cloud step. Tests use fakes. Each role uses its own ra-quota pick route with independent families. Start nothing before 15:00 ICT 2026-12-08.

Gates: Light gates. One Red stage. One Green stage. One Review A pass.

## Phase 1

- [x] 1.1 Find every retired Gemini name in apps/reading-advantage (gemini-2.0-flash-001, gemini-2.0-flash-lite, gemini-2.0-flash-thinking-exp-01-21, any other) and the 9 googleModel callers. List file and line.
  Evidence: grep of apps/reading-advantage at HEAD 2e9662dc4:
  Retired or doubtful names, all in apps/reading-advantage/utils/google.ts:
  - line 35 googleModelAudio = "gemini-2.0-flash-lite" (retired, Vertex 404)
  - line 36 googleModel = "gemini-2.0-flash-001" (retired, Vertex 404)
  - line 37 googleFlashThinking = "gemini-2.0-flash-thinking-exp-01-21" (retired; no caller imports it)
  - line 38 googleImages = "imagen-4.0-generate-001" (no caller found in apps/reading-advantage; PM to confirm it is served)
  - line 39 googleProPrewiew = "gemini-2.5-pro" (PM to confirm it is served; used by article-generator and stories-chapters-generator)
  Nine caller files under apps/reading-advantage/server (file:line of import and use):
  - controllers/translation-controller.ts:9, :335 (googleModel)
  - utils/generators/evaluate-rating-generator.ts:8, :67 (googleModel)
  - utils/generators/topic-generator.ts:5, :31 (googleModel)
  - utils/generators/question-generator.ts:6, :75 (googleModel)
  - utils/generators/translation-generator.ts:2, :52, :101, :148 (googleModel)
  - utils/generators/audio-generator.ts:15, :47 (googleModelAudio)
  - utils/generators/word-list-generator.ts:4 (also imports googleModel, unused), :101 (googleModelAudio)
  - utils/generators/article-generator.ts:7 (also imports googleModel, unused), :100, :104 (googleProPrewiew)
  - utils/generators/stories-chapters-generator.ts:12 (also imports googleModel, unused), :395 (googleProPrewiew)
  Test mock: __tests__/qa-lesson-page/translate-stored.test.ts:30 mocks googleModel as "mock-model".
- [ ] 1.2 PM step. The PM lists the models served in us-central1 for gemini-2.0-flash-001, gemini-2.0-flash-lite, gemini-2.5-pro and imagen-4.0-generate-001, and names a served replacement for each retired name.
- [ ] 1.3 Red then Green (light gates): replace the names in apps/reading-advantage/utils/google.ts and other files. Keep each caller's behaviour. Tests use fakes and assert the new names.
- [ ] 1.4 One Review A pass (a different family from Red and Green). PR with the change and tests. Merge.
- [ ] 1.5 Make measure/tracks/reading_phase_1_20261127/release-4-commands.md from release-3-commands.md: build from the new merge commit. Fix the storage pre-check to "gcloud storage ls" run by the PM.
- [ ] 1.6 PM runs release 4. The tag-URL proof of translate plus wordlist upload must pass before the traffic move and the key disables. Then close credential_rotation_20261206 task 1.5a and 1.6.
