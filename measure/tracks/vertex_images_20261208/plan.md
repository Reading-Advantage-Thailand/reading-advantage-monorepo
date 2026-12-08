# Plan — Vertex images

PM outcome: reading-live-ai, rank 1. Track vertex_models_20261208 is in the same outcome.

Why: Image generation fails. imagen-4.0-generate-001 retired 2026-06-30. Article and story generation fail on the image step.

Rules: The PM runs every cloud step. Tests use fakes. Each role uses its own ra-quota pick route with independent families.

Gates: Light gates. One Red stage. One Green stage. One Review A pass.

## Phase 1

- [x] 1.1 Read image-generator.ts and its callers. List what the replacement model needs. The candidates are gemini-2.5-flash-image and gemini-3.1-flash-lite-image. Both need generateContent with image output. Both need responseModalities in the installed @ai-sdk/google-vertex. [commit: 8acbfe7]
  Q1 today: `experimental_generateImage` with `google.image(googleImages)` and `providerOptions.vertex` aspectRatio `1:1` plus personGeneration `allow_all` (image-generator.ts:1,21-30). The result `image.base64` writes to `data/images/<articleId>.png` and uploads to `images/<articleId>.png` (image-generator.ts:32-38; constants.ts:4). The loop retries 5 tries with exponential backoff (image-generator.ts:14,55-57). Article callers await it (generator-controller.ts:429,868). Story callers catch the error and delete the story (stories-generator.ts:144,150,307,320).
  Q2 new shape: `generateText` with `google(<model>)` forwards `providerOptions.google.responseModalities` and `imageConfig.aspectRatio` (google dist:591,672-688,1041-1044). The image lands in `result.files` with base64 and mediaType (google dist:1141-1145; ai types:479-493,693). `google.image(<name>)` rejects no Gemini name and builds a `:predict` call (vertex dist:385,396,263). Keep aspect ratio `1:1` through `imageConfig`. The SDK forwards it.
  Q3 personGeneration: the text options schema has no personGeneration field (google dist:590-591). The SDK does not forward it on the text path. It gives no error for the dropped key. The alternative is `providerOptions.google.safetySettings` (google dist:616,1052). Drop personGeneration. Keep the default safety thresholds.
  Q4 URL: the Vertex provider builds the global host with a v1beta1 path (vertex dist:350-351) and returns the chat model for `google(<model>)` (vertex dist:369,392). The chat model posts to `models/<model>:generateContent` (google dist:581,1078). A non-streaming `generateText` call suffices. The SDK parses file parts in that path (google dist:1141-1145).
  Q5 tests: `sensitive-auth-boundaries.test.ts:121` and `content-quality-gate.test.ts:112` mock the generator module. `google-models.test.ts:62-63` pins the old imagen name and must change. The fitting fake is real `createVertex` with fake fetch and fake auth (google-models.test.ts:134-190). The legacy script `packages/reading-advantage-scripts/googleai.js:24,29` holds its own `imagen-3.0-generate-001` value. It is not migrated here. Science keeps its own generator (science image-generator.ts:148-153).
  Q6 risks: `imageConfig.imageSize` is optional with no schema default (google dist:689). Set aspect ratio `1:1` explicitly. The API media type decides PNG or JPEG. The code writes a `.png` name today and sets no content type on upload (image-generator.ts:35,38; uploadToBucket.ts:12-15). A TEXT plus IMAGE response can carry a text part. Empty `files` must throw inside the retry loop.
- [x] 1.2 PM step. The PM calls the candidate image models in global. The PM names one served name. [commit: 8acbfe7]
  PM result 2026-12-08 17:05 on project reading-advantage: imagen-4.0-generate-001, imagen-4.0-fast-generate-001, imagen-4.0-generate-002, imagen-5.0-generate-001 and gemini-3.5-flash-image give 404 in the model catalog. In global, gemini-2.5-flash-image, gemini-3.1-flash-image and gemini-3.1-flash-lite-image exist. A text-only call to each answers 400, not 404. gemini-3-pro-image-preview is a preview. Do not use it.
  Decision: `googleImages` becomes `gemini-3.1-flash-image` in the global location with the same client as the text models. The Imagen predict call becomes a generateContent call with the image response modality. Keep the size and aspect behaviour of each caller as close as the model allows. Tests use fakes.
- [x] 1.3 Red then Green (light gates). Tests use fakes and assert the new name and request shape. [commit: 8009111]
  Red asserts `googleImages === gemini-3.1-flash-image`. `generateImage` calls `generateText` through `google(googleImages)` with the image response modality. It reads the image from the result files. It keeps retries, the write path and the upload. One Red stage. One Green stage.
  Red evidence: apps/reading-advantage/__tests__/generators/image-generator.test.ts at 6a4532a1156635bf3fc9b7d6320ef6344b3c6a7c. The role log records the jest result: measure/runs/vertex_images_20261208/mid-red-082a60d.log.
  Green evidence: apps/reading-advantage/utils/google.ts and apps/reading-advantage/server/utils/generators/image-generator.ts at 8009111172ffa8b1b28a6ff4f3c23134904232ab. The role log records the jest and type check results: measure/runs/vertex_images_20261208/jr-green-ba8a1d2.log.
- [x] 1.4 One Review A pass. PR with the change and tests. Merge. [commit: a9467e8] PR: https://github.com/Reading-Advantage-Thailand/reading-advantage-monorepo/pull/16
  Review A PASS at 9adf22be4 (route openai/gpt-6.2-sol#high). Evidence: measure/runs/vertex_images_20261208/review-a-9adf22b.json.
  PR 16 checks: architecture hash step red (old, owner master_ci_green task 1.15); app check lost its runner (infrastructure); local tests 5 suites exit 0.
- [x] 1.5 Include it in the next release sheet (measure/tracks/reading_phase_1_20261127/release-5-commands.md). [commit: 6c0eb88]
- [x] 1.6 PM runs release 5 from measure/tracks/reading_phase_1_20261127/release-5-commands.md; the tag-URL image proof must pass before the traffic move. [commit: 547e41c]
  Release 5 passed on the tag URL (real image generated: PNG 1024 x 1024, 1855335 bytes, public GET 200, 0 'Failed to generate image' lines), traffic on reading-advantage-web-00822-zec at 13:29:49Z, 0 ERROR lines in the watch window; evidence: reading_phase_1_20261127/release-5-commands.md Run record.
