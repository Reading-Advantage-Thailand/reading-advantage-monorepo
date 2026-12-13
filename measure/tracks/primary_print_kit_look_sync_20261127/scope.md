# Scope note — Primary print kit look sync

Track: `primary_print_kit_look_sync_20261127`. Task 1.1. Written 2026-12-13.
Source: Workbooks read only (`git show`, `git log`, `git diff`, `git ls-tree`). No Workbooks file was changed.
Facts that I did not check are marked "not verified".

## 0. Facts that decide the design

| Fact | Evidence |
|------|----------|
| The kit prints one lesson. It has no title page, no preface, no table of contents. | `render.ts` builds one `lesson-0` div. Only `print/page.tsx` calls `renderPrintLesson`. |
| The current pin is `c58fa54` (2026-10-07). The Workbooks head is `c98fbe81`. 3173 commits lie between them. | `kit.generated.ts` header; `git log c58fa54..HEAD`. |
| The newest Workbooks commit on the kit paths and the new paths is `d9a83b24` (2026-12-13 07:38). | `git log -1 HEAD -- <paths>`. `d9a83b24` is an ancestor of the head. |
| `styles.ts` and `icons.ts` have no commit after `c58fa54`. | `git diff --stat c58fa54 HEAD`. |
| The Workbooks classic golden file `origins-3.2/print/golden/lesson-05-no-key.html` is the same at `08bb160` and at the head. Its body equals the monorepo fixture. | `cmp` of both blobs; body compare. |
| `primary_template.html` is now a shell. It loops over `lesson_sections` and calls one partial for each section. | Template line 1551: `{{#each lesson_sections}}{{> (lookup . "partial") @root number=number}}`. |
| Workbooks has print data for 5 books only: origins-1, origins-2, origins-3.1, origins-3.2, quest-4. All print in the classic look. | `git ls-tree -r HEAD content/primary` for `/print/`. |
| The print export record has no `look` field. | `dashboard/lib/print/print-export.ts` (`PrintExport`). |
| The monorepo catalogue lists the keys `o1`, `o2`, `o3-1`, `o3-2`, `q4`. Quest 5 and later are not in it. | `docs/primary-book-editions.md` line 24. |

## 1. What reaches the kit through the current allowlist

The allowlist is `PRINT_KIT_PATHS`: template, icons, styles, utils, and the font folder.

| Change | Path in Workbooks | Reaches the kit today? |
|--------|-------------------|------------------------|
| 1 Badge fit (`160dc453`) | `chibi-quest-styles.ts` (+3 −1) | No. The file is not in the allowlist. |
| 2 Table of contents (`d9a83b24`) | `chibi-quest-styles.ts` (+4) | No. Same file. |
| 3a Keep container CSS (`714893dc`) | `chibi-quest-styles.ts` (+15 −4) | No. Same file. |
| 3b Keep container markup (`714893dc`) | `partials/primary/read-the-article.html` (+94 −69) and its call from `primary_template.html` | No. The kit copies the template only. The template at the pin holds the old monolith. The partials are not in the allowlist. |
| 3c Series-matched preface (`714893dc`) | `lib/preface-loader.ts`, `compile/route.ts` | No. Not in the allowlist. The kit does not need it (see section 3). |
| 4 Red fixture (`d83c57fe`) | `__tests__/fixtures/section-order-hashes.json`, `__tests__/quest-5-fix-r1.test.ts` | Not a kit path. These are Workbooks tests. The port writes monorepo tests. |

Two more files that the chibi look needs are not in the four commits:

- `chibi-quest-styles.ts` as a whole (248 lines, added by `76b5975d`).
- The 9 chibi font files (Fredoka, Mitr, Quicksand) and 4 licence texts. The font folder is in the allowlist, so the sync copies them at the new pin.

## 2. How Workbooks composes the look

| Question | Answer |
|----------|--------|
| Where is the class? | On the `<body>` tag: `<body class="look-chibi-quest">` (`workbook-document-wrapper.ts`, `bodyTag`). The base rule is `body.look-chibi-quest`. A class on a wrapper div would not match it. |
| Who chooses the look? | The book folder, not an option of the print. `bookLook(book)` in `lib/look.ts` returns `chibi-quest` for `quest-5`, `quest-6.1`, `quest-6.2`, `adventure-7.1` to `adventure-9.3`. All other books are `classic`. `project.json` can also carry a `look` (`parseLook`). |
| What assembles the CSS? | `documentHead()` in `workbook-document-wrapper.ts`. It writes the classic `getPrintStyles(theme, { pageSize, cover })` first. Then `lookStyle()` adds `<style data-look="chibi-quest">` with `chibiQuestFontFaceCss()` and `getChibiQuestStyles()`. The look CSS comes after the classic CSS. |
| What changes in the theme? | `bookTheme()` returns `CHIBI_QUEST_THEME` (`#5c391a`, `#a8781a`, flat). Classic uses the series colors. |
| What changes in the template? | `renderMultipleLessons(..., { look })` sets `look` and `chibi_quest` in the Handlebars context. Partials read `chibi_quest` (step names, the keep container, the hero row). |
| What did `714893dc` change in the compile route? | One call: `getPrefaceByCefrLevel(cefrLevel)` became `getPrefaceBySeries(seriesName, cefrLevel)`. The route builds a whole book. A lesson print does not use it. |
| What does the monorepo emit today? | A `<body>` with no class, no look CSS, 17 classic font faces, and the series colors from `themeColors(seriesName)`. It has no `look` input. |

## 3. The smallest design

### 3.1 Pin

Pin `d9a83b24` (see section 5). It is the newest commit that touches any path of the port.

### 3.2 New kit fields and paths (`contracts.ts`)

`PRINT_KIT_PATHS` gets three entries:

- `chibiStyles`: `dashboard/lib/document-wrapper/chibi-quest-styles.ts`
- `partialsDir`: `dashboard/templates/partials/primary/`
- `sharedPartialsDir`: `dashboard/templates/partials/shared/`

`printKitSchema` gets three fields:

- `partials`: record of partial name to source. Names are `primary/<id>` and `shared/<id>`. 15 entries expected (13 primary, 2 shared).
- `chibiCss`: the output of `getChibiQuestStyles()`. It has no theme token.
- `chibiTheme`: `{ primary, secondary, gradient }` from `CHIBI_QUEST_THEME`.

`PRINT_FONT_FILE` needs no change. The new woff2 names and the `OFL-*.txt` names already match. `andika-*.ttf` stays out.

### 3.3 Sync (`sync.ts`)

- `KIT_PATHSPEC` takes the three new paths. `latestKitCommit` and `--check` then follow the wider set.
- `buildKit` reads the two partial folders with `git ls-tree` and `git show`. It runs the same esbuild evaluator on `chibi-quest-styles.ts` to get `chibiCss` and `chibiTheme`. The file imports only a type, so the evaluator works (verified by reading the imports).
- `writeKit` is unchanged except the kit shape.
- `copyFixture` is unchanged.

### 3.4 Render (`render.ts`)

- Register the 15 partials in the isolated `hbs` instance with `hbs.registerPartial`.
- Add `lesson_sections`, `answer_key_mc`, `answer_key_vocab`, `answer_key_sentence`, `answer_key_page`, `look`, `chibi_quest` to `prepareLessonData`. Port the default 13-id order from `template-renderer.ts` (`buildLessonSections`).
- Add `printLookOf(print)`: the optional `look` field of the print data wins. Else derive from `seriesName` with the list of `CHIBI_QUEST_BOOKS` written as series names (Quest 5, 6.1, 6.2; Adventure 7.1 to 9.3). Default: classic.
- For `chibi-quest`: write `<body class="look-chibi-quest">`. Add a second `<style data-look="chibi-quest">` after the classic style. It holds 9 chibi font faces (at `/print-fonts/`) and `chibiCss`. Use `chibiTheme` for the three theme tokens.
- For `classic`: emit the same head and body tag as today. The head must not change.

### 3.5 Preface

`preface-loader.ts` serves the whole-book compile only (`wrapWorkbookDocument`, `generatePrefaceSection`). The lesson print has no preface page. The monorepo needs the CSS only. Default: do not port `preface-loader.ts`. Record this under task 1.2. The `.section-toc` rules (change 2) come with `chibiCss` and have no effect on a lesson print. They stay for byte equality with Workbooks.

### 3.6 Kit guard (`kit-guard.ts`)

- Run the script, event-handler, and external-URL checks on every partial, not on the template alone.
- Run the external-resource check on `chibiCss`.
- Require the 15 partial names. Refuse a missing name.
- Keep the font allowlist check.

## 4. The byte-identical classic golden

| Item | Value |
|------|-------|
| Test | `render.test.ts`, "has a body equal to the Workbooks golden fixture (whitespace normalized)" (line 137). |
| Fixture | `__fixtures__/origins-3.2-5-no-key-body@08bb160.html`, with `origins-3.2-5@08bb160.json`. |
| What stays equal | The whitespace-normalized `<body>` of the classic render equals the fixture. The QR code data URL is reduced to its pixel width, as today. |
| What else must stay | The classic `<head>`: 17 font faces, `@page` A4 with 20 mm margin, no `__THEME_` token, no `unpkg.com`, the print bridge. The classic render has no `look-chibi-quest` and no chibi font face. |
| Risk | The new template body comes from partials. Workbooks hashes (`FULL/primary`) did not move in `d83c57fe`. That does not prove equality with the `08bb160` golden. Not verified. The test is the proof. |

## 5. The Workbooks head and the pin

- Workbooks HEAD is `c98fbe81` (2026-12-13 09:08). The kit paths and the new paths are identical at `d9a83b24` and at HEAD (both give the same diff stat against `c58fa54`).
- `d9a83b24` is an ancestor of the head, and no later commit touches these paths.
- Proposed pin: `d9a83b24e981c754364b7fe919456b1e0abad243`.

Pinning it brings in more than the four named changes. 24 Workbooks commits touch these paths between `c58fa54` and `d9a83b24`:

| Group | Commits |
|-------|---------|
| Chibi look, fonts, kit (2026-10-20) | `50fdec2a`, `c3ebffc3`, `76b5975d` |
| Storytime fonts (2026-10-26) | `399d9cb0` (adds OFL-andika and 2 ttf files; the sync skips the ttf files) |
| Chibi look tuning (2026-11-19 and 11-20) | `cbb076ef`, `0b2bd81f`, `9b95646e`, `95345e90`, `178a4e2f`, `8178f200`, `967cef13`, `78b97a90`, `dfb0df65`, `e560ff21`, `679bca36`, `3d53b37e`, `6bee5de2` |
| Per-section partials, `section_order`, crossword, word search (2026-12-03) | `80856101`, `19b5dd8a`, `5e266f4d`, `23ee6246` |
| The four named changes (2026-12-13) | `714893dc`, `160dc453`, `d9a83b24` (plus Red `d83c57fe`, a test) |

Diff stat of the paths, `c58fa54` to `d9a83b24`: 36 files, 1590 insertions, 745 deletions. Files:

| File | Lines |
|------|-------|
| `dashboard/templates/primary_template.html` | +1 −744 (the sections move to partials) |
| `dashboard/lib/document-wrapper/utils.ts` | +11 −1 (`bookTheme`) |
| `dashboard/lib/document-wrapper/chibi-quest-styles.ts` (new) | +248 |
| `dashboard/lib/document-wrapper/types.ts` (new to the paths; not copied) | +8 |
| `dashboard/lib/preface-loader.ts` (not copied) | +27 |
| `dashboard/templates/partials/primary/*.html` (13 new) | +33, +43, +41, +65, +24, +64, +28, +89, +196, +37, +50, +44, +128 |
| `dashboard/templates/partials/shared/crossword.html`, `word-search.html` (new) | +45, +26 |
| `dashboard/assets/print-fonts/` | 9 new woff2 (fredoka 500/600/700, mitr 400/500/700, quicksand 400/500/700); OFL-andika, OFL-fredoka, OFL-mitr, OFL-quicksand (+94, +93, +93, +93); 2 andika ttf (not copied); README.md (+8 −1) |

Note: `utils.ts` now imports `./chibi-quest-styles`. The kit stores `utils.ts` as text only. No monorepo code runs it. (Verified: `render.ts` reads `iconsSource` only.)

## 6. Tests for task 1.1 and files for task 1.2

### 6.1 Tests (all new, in `packages/domain/src/primary-books/print/__tests__/`)

New file `chibi-look.test.ts`:

| Test name | Asserts | Fails today because |
|-----------|---------|---------------------|
| `kit carries the chibi CSS and the partials` | `PRINT_KIT.chibiCss`, `chibiTheme`, and 15 `partials` exist; `PRINT_KIT_PATHS` has the 3 new entries | The fields and entries do not exist. |
| `badge fit: .badge has white-space: nowrap and .level-badges has flex-shrink: 0` | Both rules are in `chibiCss` (change 1) | `chibiCss` is undefined. |
| `table of contents: the 3 .section-toc rules` | `line-height: 1.65`; `margin-top: 0; margin-bottom: 16px`; `margin: 0; padding-bottom: 17mm` (change 2) | Same. |
| `keep container CSS` | `.chibi-step3-keep` has `break-inside: avoid`; step header and QR box have `break-after: avoid` (change 3) | Same. |
| `chibi render: one keep container, div balance in step 3` | Exactly one `<div class="chibi-step3-keep">`. The step 3 section has equal div opens and closes. No negative depth. (Port of Workbooks row R31 without the hash.) | `render` has no look. |
| `chibi render: look class, style order, fonts, theme` | `<body class="look-chibi-quest">`; the `data-look="chibi-quest"` style comes after the classic style; 26 faces at `/print-fonts/` and all in `PRINT_KIT.fonts`; theme color `#5c391a`; no `__THEME_` | Same. |
| `chibi render: app step names` | Step 3 title is "First Reading" in chibi and "Read the Article" in classic | `chibi_quest` is not in the context. |
| `classic render: no chibi trace` | No `look-chibi-quest`, no `data-look`, 17 faces, no `chibi-step3-keep` | Passes today. It guards the port. |
| `look selection` | `printLookOf`: "Quest 6.2" and "Adventure 9.3" give chibi; "Origins 3.2" and "Quest 4" give classic; an explicit `look` wins | The function does not exist. |
| `lesson print has no preface and no table of contents` | The document has no `section-toc`, no preface text | Passes today. It records the decision of section 3.5. |

Edits to `kit-guard.test.ts` (task 1.1 writes them, red today):

| Test name | Asserts | Fails today because |
|-----------|---------|---------------------|
| `accepts the generated kit` (changed) | 29 woff2 files (20 + 9) | The kit has 20. |
| `refuses a script tag, an event handler, or an external URL in a partial` | Each throws | The guard ignores partials. |
| `refuses an external resource in the chibi CSS` | `@import` throws | The guard ignores `chibiCss`. |
| `refuses a kit with a missing partial` | Throws and names the partial | No such check. |

`render.test.ts`, "has a body equal to the Workbooks golden fixture", stays as it is. It must pass at the new pin (task 1.2). The "template fields" test ("gives the template only fields …") must walk the partials and add the new derived names. Task 1.2 owns that edit.

### 6.2 Files for task 1.2

- `packages/domain/src/primary-books/print/contracts.ts`
- `packages/domain/src/primary-books/print/sync.ts`
- `packages/domain/src/primary-books/print/kit-guard.ts`
- `packages/domain/src/primary-books/print/render.ts`
- `packages/domain/src/primary-books/print/kit.generated.ts` (regenerated)
- `packages/domain/scripts/sync-print-kit.ts` (header comment only)
- `apps/primary-advantage/public/print-fonts/` (9 woff2 and 4 OFL texts added by the sync)
- `packages/domain/src/primary-books/print/__tests__/kit-guard.test.ts`, `render.test.ts`, `chibi-look.test.ts`
- `apps/primary-advantage/.../print/__tests__/page.test.tsx` only if it asserts the kit commit or the font count. Not verified.

Command: `pnpm --filter @reading-advantage/domain exec tsx scripts/sync-print-kit.ts --commit d9a83b24e981c754364b7fe919456b1e0abad243` (the script refuses a dirty kit path in either repository).

## 7. Risks and open questions for the PM

| # | Question | Default |
|---|----------|---------|
| 1 | The order names `preface-loader.ts`. A lesson print has no preface. Port it anyway? | No. Port the CSS only. Record the decision. |
| 2 | The pin `d9a83b24` brings 24 commits (3 of the 4 named, plus 21 more). This includes the partial template and the `section_order` and crossword work. Accept? | Yes. The classic golden test is the gate. If it fails, stop and report. Do not change the golden. |
| 3 | The print data has no `look`. The monorepo must choose it. | Derive it from `seriesName` (the `CHIBI_QUEST_BOOKS` list). Accept an optional `look` field that wins. Workbooks stays unchanged. |
| 4 | Print data may carry `section_order` or crossword and word-search data. The kit has no crossword view code. Not verified whether any export holds `section_order`. | The kit prints the default 13 sections and ignores `section_order`. Report any export that holds it. |
| 5 | Task 1.3 needs a chibi lesson to compare. Workbooks has no chibi print export, and the monorepo catalogue has no Quest 5 or later book. | Build the print data of one Quest 6.2 lesson from a Workbooks lesson file (read only, output in the scratch folder). Print it with the kit. Compare with the Workbooks `lessonDocument` output at the pin. Not verified that the Workbooks scripts run without writing in that repository. |
