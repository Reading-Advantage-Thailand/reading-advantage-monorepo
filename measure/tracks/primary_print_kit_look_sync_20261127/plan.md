# Plan — Primary print kit look sync

Status: active since 2026-12-13 (PM 2026-12-13 08:10: funded, outcome primary-levels-5-9-monorepo, rank 2).

Light card. One registry line in `measure/tracks.md`. No spec, no review, no gates.
The PM named the done condition: the four changes in the repository, evidence on the three tasks, the SHA sent to the PM.
The archived print kit track is `primary_parity_print_lesson_20261011`.

## Phase 1 [checkpoint: f59d286]

- [x] 1.1 Scope and tests: read the Workbooks files at 160dc453, d9a83b24, 714893dc and d83c57fe (read only) and write measure/tracks/primary_print_kit_look_sync_20261127/scope.md (the file list of the port, the design, the risks); then write the tests that fail today (the three CSS rule groups, the keep container, the series-matched preface, the classic golden byte-identical) and commit them alone. Evidence: commit SHA. `c175901`
  - Evidence: Red command `pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print` exit 1, 15 failed and 17 passed. The 11 chibi-look tests and 4 kit-guard tests fail for the right reasons: kit pinned at c58fa54, chibiCss, chibiTheme and partials undefined, printLookOf missing, the look class absent, 20 woff2 files instead of 29.
  - Evidence: controls that pass today: classic render has no chibi trace, lesson print has no preface or table of contents, the classic golden body test.
  - Evidence: 25 mutations (m1 to m25) of a simulated implementation each failed a named test. The simulated implementation passed 20 of 20. Lint exit 0 and tsc exit 0.
  - Evidence: files `packages/domain/src/primary-books/print/__tests__/chibi-look.test.ts`, `packages/domain/src/primary-books/print/__tests__/kit-guard.test.ts`, `measure/tracks/primary_print_kit_look_sync_20261127/red-tests.md`, log `measure/runs/primary_print_kit_look_sync_20261127/mid-red-c175901.log`.
  - Decisions (orchestrator): CSS only (no preface-loader). Pin d9a83b24e981c754364b7fe919456b1e0abad243 with its 21 extra commits (the classic golden is the gate). Look derived from seriesName with an optional look field. section_order and crossword ignored. Task 2.1 builds a Quest 6.2 comparison lesson in scratch.
- [x] 1.2 Port: make the print kit carry the four changes (extend PRINT_KIT_PATHS and the sync only as the scope note says), regenerate kit.generated.ts with the sync script, all kit tests pass, the classic golden is byte-identical. Evidence: commit SHA. `4b9a717`
  - Evidence: Green command `pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print` exit 0, 3 files, 32 tests pass. The classic golden body test passes unchanged at the pinned Workbooks commit.
  - Evidence: the full domain suite passes (200 files, 2591 tests; 4 files and 19 tests skipped). The primary print page suite passes (8 tests). Domain and primary-advantage tsc pass. Domain eslint exit 0 with warnings.
  - Evidence: the sync ran at the pin d9a83b24e981c754364b7fe919456b1e0abad243 and wrote 38 font files (9 woff2 and 4 OFL texts new under `apps/primary-advantage/public/print-fonts/`).
  - Evidence: files `contracts.ts`, `sync.ts`, `kit-guard.ts`, `render.ts`, `kit.generated.ts` (regenerated) in `packages/domain/src/primary-books/print/`. Edited tests: `render.test.ts`, `sync-print-kit.test.ts` (new required kit paths in the fixtures) and the primary print page test (it asserted the old kit commit).
  - Evidence: route openai/gpt-6-luna#high, Red claude-agent/sonnet#high. Log `measure/runs/primary_print_kit_look_sync_20261127/jr-green-81dec58.log`.
  - Note: the doctor step failed with "V2 reconciliation manifest is invalid: Analyzer input snapshot hash does not match current bytes". The closeout handoff refreshes the V2 pin json, as for the earlier cards.
  - Evidence (orchestrator): `node scripts/ci/affected-apps.mjs` on the unpushed range lists accounts, codecamp-advantage, marketing, primary-advantage, reading-advantage, sales-advantage and workbooks. It lists no www-reading-advantage, so there is no direct deploy. The gated apps would build no-traffic candidates.
## Phase 2: Compare and report

- [x] 2.1 Compare and report: print one Primary lesson with the kit and compare it with the Workbooks print of the same lesson at the pinned commit; record the comparison path under this task; push to master as the repository allows (no deploy); send the commit SHA to the PM. Evidence: the comparison path and the SHA. `642936e`
  - Evidence: lesson Quest 6.2 lesson 5 "Ben, Meet Me at Ten" (q6-2/5). Comparison path: `measure/tracks/primary_print_kit_look_sync_20261127/print-check/comparison.md`.
  - Evidence: the kit body equals the Workbooks body at the pin d9a83b24e981c754364b7fe919456b1e0abad243 (whitespace normalized, 77217 characters each). Allowed differences: the QR mask (2 codes), the font src URL against the data URL, the head script (Paged.js against the print bridge).
  - Evidence: the look CSS is equal except the font-face src. The body class look-chibi-quest is in both. Each body holds one .chibi-step3-keep. Step 3 divs: 30 of 30. Whole body: 319 of 319.
  - Evidence: PDFs (Chrome A4 plain print) hold 15 pages each (kit 1745078 bytes, Workbooks 1745091 bytes). The text is equal on every page. Page images at 50 dpi: 13 of 15 are byte-equal. Pages 4 and 12 differ only in the QR box.
  - Not verified: a real browser print page, the other 13 lessons, and the pictures (the pictures use local /api/files URLs because l05.json has db.new.articleId and no db.legacy).
- [x] 2.2 Classic print sweep: render two lessons each of Origins 1, Origins 2, Origins 3.1 and Quest 4 with the kit and with the Workbooks code at the pin (read only, scratch copy), compare the bodies and the classic print CSS block, record the result in measure/tracks/primary_print_kit_look_sync_20261127/print-check/classic-sweep.md. No code change; a difference that is not allowed goes to Green. `66b2a39`
  - Evidence: 8 lessons compared: Origins 1 l01 and l14, Origins 2 l01 and l11, Origins 3.1 l01 and l03, Quest 4 l01 and l09. In all 8 the kit body equals the Workbooks body at the pin d9a83b24e981c754364b7fe919456b1e0abad243 (whitespace normalized). The classic print CSS blocks are equal.
  - Evidence: allowed differences only: the QR masks, the font src URL against the data URL, the head script, and the document length (from the font src).
  - Evidence: control: the Origins 3.2 lesson 5 Workbooks render is byte-equal to its golden `lesson-05-no-key.html`, and the kit body equals the golden body. Only Origins 3.2 has golden files at the pin.
  - Not verified: PDFs, the other 48 lessons, a real browser print page. The Workbooks node_modules is the head install.
  - Evidence: record `measure/tracks/primary_print_kit_look_sync_20261127/print-check/classic-sweep.md`.
- [x] 2.3 Closeout: archive the card. Push master. Report the facts changed. Send the commit SHA of the port to the PM. `4b9a717`
  - Evidence: the port SHA for the PM is 4b9a71739f9adcb6bea98130645013f7e4a2a625. The pushed head with the port is 0700e1596 (2026-12-13 10:24:51 ICT).
  - Evidence: facts for the PM: preface-loader.ts is not ported (CSS only; a lesson print has no preface page).
  - Evidence: the pin d9a83b24e981c754364b7fe919456b1e0abad243 brings 21 more Workbooks commits than the four named.
  - Evidence: 11 chibi series print in the chibi look and the catalogue lists no book of Quest 5 or later.
  - Evidence: classic output equals Workbooks at the pin for 70 of 70 print files (HTML, not printed pages).
  - Evidence: the kit is not live: the push built four no-traffic candidates (accounts-00041-yij, primary-advantage-app-00172-kek, codecamp-advantage-00042-tuf, marketing-00047-gab) and the PM promotes them in a separate step.
  - Evidence: no www deploy; no customer-facing change.
