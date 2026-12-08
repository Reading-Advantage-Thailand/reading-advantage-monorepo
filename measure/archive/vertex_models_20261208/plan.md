# Plan — Vertex models

PM outcome: reading-live-ai, rank 1. Track credential_rotation_20261206 is in the same outcome.

Why: Translate returns 500 in production. Wordlist returns 500 in production. Every googleModel caller (9 files) returns 500 in production. Gemini 2.0 model names are retired.

Rules: The PM runs every cloud step. Tests use fakes. Each role uses its own ra-quota pick route with independent families. Start nothing before 15:00 ICT 2026-12-08.

Gates: Light gates. One Red stage. One Green stage. One Review A pass.

## Phase 1

- [x] 1.1 Find every retired Gemini name in apps/reading-advantage (gemini-2.0-flash-001, gemini-2.0-flash-lite, gemini-2.0-flash-thinking-exp-01-21, any other) and the 9 googleModel callers. List file and line. Commit: f34ca302dec225be165ed52b309fd69365af4455.
  Evidence: grep of apps/reading-advantage at HEAD 2e9662dc4:
  Retired or doubtful names, all in apps/reading-advantage/utils/google.ts:
  - line 35 googleModelAudio = "gemini-2.0-flash-lite" (retired, Vertex 404)
  - line 36 googleModel = "gemini-2.0-flash-001" (retired, Vertex 404)
  - line 37 googleFlashThinking = "gemini-2.0-flash-thinking-exp-01-21" (retired; no caller imports it)
  - line 38 googleImages = "imagen-4.0-generate-001" (retired 2026-06-30; caller: server/utils/generators/image-generator.ts:5,22 through the shared Vertex client)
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
  Finding: article-generator and stories-chapters-generator also fail in production, because gemini-2.5-pro is retired.
  Correction (Review A F1): image-generator.ts uses googleImages. Article generation awaits it (generator-controller.ts:429,868). Story generation calls it (stories-generator.ts:144,307). Story generation deletes the story on failure (stories-generator.ts:150,320).
  Article and story generation still fail on the image step after this change. This change does not restore article and story generation.
  This change restores translate, wordlist, rating, topic, question and audio text calls. This change restores the text part of article and story generation.
- [x] 1.2 PM step. The PM lists the models served in us-central1 for gemini-2.0-flash-001, gemini-2.0-flash-lite, gemini-2.5-pro and imagen-4.0-generate-001, and names a served replacement for each retired name. [commit: 3ccff56]
  Source: Google Vertex model-versions page, read 2026-12-08, https://cloud.google.com/vertex-ai/generative-ai/docs/learn/model-versions
  Decision (orchestrator, 2026-12-08): the work does not wait for the PM. Red and Green use the replacement names that the Google page lists. The PM still checks the names in us-central1 with a real call before release 4 (task 1.6). If the PM serves a different name, one line in utils/google.ts changes.
  Historical, replaced by the final map:
  - gemini-2.0-flash-001 and gemini-2.0-flash-lite: retired 2026-06-01. Page replacement: gemini-3.5-flash-lite. New googleModel and googleModelAudio value: gemini-3.5-flash-lite.
  - gemini-2.5-pro: retired 2026-10-20. Page replacement: gemini-3.8-flash or gemini-3.5-flash. New googleProPrewiew value: gemini-3.5-flash.
  - gemini-2.0-flash-thinking-exp-01-21: not on the page, no caller. New googleFlashThinking value: gemini-3.5-flash.
  - imagen-4.0-generate-001: retired 2026-06-30. Replacement: gemini-2.5-flash-image. image-generator.ts:5,22 uses googleImages. The googleImages line stays unchanged in this change.
  Final names: the PM's real calls on 2026-12-08 16:05 set the location to global. Global serves gemini-3.5-flash and gemini-3.5-flash-lite. us-central1 does not serve them. Green uses these values.
  FINAL MAP (use this): location global; googleModel gemini-3.5-flash; googleModelAudio gemini-3.5-flash-lite; googleFlashThinking gemini-3.5-flash; googleProPrewiew gemini-3.5-flash; googleImages unchanged (separate card)
  Evidence: the PM's real Vertex calls on 2026-12-08 16:05 ICT named the final map (location global; gemini-3.5-flash; gemini-3.5-flash-lite); release 4 proved the names live on the tag URL (see task 1.6).
- [x] 1.3 Red then Green (light gates): replace the names in apps/reading-advantage/utils/google.ts and other files. Keep each caller's behaviour. Tests use fakes and assert the new names. Red commit: 7fd8e1ca3c4bb506f49d674f6fa3defe2d6180c0. Green commit: fdfe205be1185fef76712eb100d28d5d94d38f67.
  Red evidence: apps/reading-advantage/__tests__/utils/google-models.test.ts at 7fd8e1ca3c4bb506f49d674f6fa3defe2d6180c0; jest exits 1 with 6 failed and 11 passed (items 1, 2 and 4(a) fail; items 3 and 4(b) pass).
  Green evidence: commit fdfe205be1185fef76712eb100d28d5d94d38f67. Jest gate exits 0 with 3 suites passed, 26 tests passed (google-models, google-vertex-adc, translate-stored). check-types exits 0. The one test edit sets the location assertion in google-vertex-adc.test.ts from us-central1 to global.
- [x] 1.4 One Review A pass (a different family from Red and Green). PR with the change and tests. Merge. Merge commit: 84532adfa6554eeb247d406ef1bd8f51f9d15480.
  Review A: FAIL at cf84b08 with one record blocker (F1), fixed by the record commit of Part A; nits F3-F5 go to tech-debt; the code is unchanged. Light card: no second Review A pass (deviation, Review A found no code blocker). Evidence: measure/runs/vertex_models_20261208/review-a-cf84b08.json
  Merged: PR https://github.com/Reading-Advantage-Thailand/reading-advantage-monorepo/pull/15, merge commit 84532adfa6554eeb247d406ef1bd8f51f9d15480. Select affected apps passed. The architecture-hash failure fails on master at the base commit without this PR. Master CI card task 1.15 owns that fix. The game-cartridges worker start timeout and the storytime PGlite 30000 ms failure are known flake classes. The deploy table excludes reading-advantage. The merge deploys nothing.
- [x] 1.5 Make measure/tracks/reading_phase_1_20261127/release-4-commands.md from release-3-commands.md: build from the new merge commit. Fix the storage pre-check to "gcloud storage ls" run by the PM. Done (commit: e62486823e3e6bf848d6248215f85fce89504261).
- [x] 1.6 PM runs release 4 from measure/tracks/reading_phase_1_20261127/release-4-commands.md. The tag-URL proof of translate plus wordlist upload must pass before the traffic move and the key disables. Then close credential_rotation_20261206 task 1.5a and 1.6. [commit: 8d9be66]
  Release 4 passed on the tag URL (translate 200 with 49 sentences, wordlist upload 200 and public object, no us-central1 log line), traffic on reading-advantage-web-00820-fen at 10:03:17Z, 0 ERROR lines in the watch window; evidence: reading_phase_1_20261127/release-4-commands.md Run record.
- [x] 1.7 Image repair is a separate card vertex_images_20261208 (imagen retired; replacement needs a predict to generateContent request change; PM checks gemini-2.5-flash-image in global). [commit: 09cdaf6]
  Evidence: the image repair moved to card measure/tracks/vertex_images_20261208/plan.md (Red, Green and Review A are done there).
