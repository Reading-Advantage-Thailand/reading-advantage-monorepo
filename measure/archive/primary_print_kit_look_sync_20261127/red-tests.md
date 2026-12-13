# Red tests — Primary print kit look sync, task 1.1

Track: `primary_print_kit_look_sync_20261127`. Written 2026-12-13. Base commit: `9f1f959185e5ffe9113dc070c88497c5cd778f12`.
Source of every expected value: the Workbooks diff of `160dc453`, `d9a83b24`, `714893dc`, and `d83c57fe`, and the Workbooks files at `d9a83b24` (read only). No expected value comes from the kit.

## Red command

```
pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print
```

Exit code: 1. Result: 3 test files, 2 failed. 32 tests, 15 failed, 17 passed.
The 17 passing tests are 12 old `render.test.ts` tests (the classic golden test is one of them), 3 old `kit-guard.test.ts` tests, and 2 controls of `chibi-look.test.ts`.
Lint: `pnpm --filter @reading-advantage/domain exec eslint <the two test files>` exit 0. Types: `pnpm --filter @reading-advantage/domain exec tsc --noEmit` exit 0.

## Tests

The tests reach the new kit fields, the `look` field, and `printLookOf` through casts. So `tsc` and lint pass today, and the tests fail at run time with a plain message.

### `__tests__/chibi-look.test.ts` (13 tests)

| Id | Test name | Rule | Today | Source of the expected value |
|----|-----------|------|-------|------------------------------|
| C1 | `kit is pinned at the Workbooks commit of the port` | `PRINT_KIT.commit` equals `d9a83b24e981c754364b7fe919456b1e0abad243` | Fails: the kit commit is `c58fa54…`. | Orchestrator decision 2. |
| C2 | `kit carries the chibi CSS and the partials` | 3 new `PRINT_KIT_PATHS` entries; `chibiCss` string with `:root {`, `--cq-wood-dark: #5c391a;`, no theme token; `chibiTheme` equals the 3 values; exactly 15 partial names (13 primary, 2 shared); the step 3 partial has one keep tag and 2 or more `{{#if chibi_quest}}`; the counter sees a second tag | Fails: `chibiStyles` is undefined. | `ls-tree` at `d9a83b24`; `CHIBI_QUEST_THEME`; `714893dc` partial. |
| C3 | `print data carries an optional look` | The schema keeps `look` (`chibi-quest`, `classic`), has no `look` when absent, and refuses `neon` | Fails: the schema strips `look`. | Scope note 3.4. |
| C4 | `badge fit: .badge has white-space: nowrap and .level-badges has flex-shrink: 0 (160dc453)` | Exact declaration list of `.look-chibi-quest .badge` (9 declarations, ending in `white-space: nowrap`); `.look-chibi-quest .level-badges` is `flex-shrink: 0`; each rule is found once. Controls: a missing declaration, a wrong value, a missing rule, a changed value, and a doubled rule are reported. | Fails: `PRINT_KIT.chibiCss` is undefined. | Diff of `160dc453`. |
| C5 | `table of contents: the 3 .section-toc rules after the h2.section-header block (d9a83b24)` | `.section-toc` is `line-height: 1.65`; `.section-toc h2.section-header` is `margin-top: 0; margin-bottom: 16px`; `.section-toc ul.toc-list` is `margin: 0; padding-bottom: 17mm`; the 3 rules come in this order after `h2.section-header::after`. Controls: 1.6, 15px, 16mm, a renamed selector, and a reversed order are reported. | Fails: same. | Diff of `d9a83b24`. |
| C6 | `keep container CSS: .chibi-step3-keep, and break-after: avoid on the step header and the QR box (714893dc)` | `.chibi-step3-keep` is `break-inside: avoid; page-break-inside: avoid`; the step header is `margin-bottom: 4px` plus the two break-after declarations; the QR box is `margin: 2px 0 4px; padding: 4px 8px` plus the two break-after declarations; no `break-inside` on `.article-image-area` or `.hero-img-box` (row R21). Four controls. | Fails: same. | Diff of `714893dc`. |
| C7 | `chibi render: one keep container, div balance in step 3` | Port of row R31 without the digest: one keep tag, one split sequence, step 3 closed, div opens equal closes, lowest depth 0, final depth 0. The container holds header, QR box, marking key, hero row in order, with one paragraph number. Paragraphs 2 and 3 follow in a second article container. The render passes the output contract and the kit guard. Controls: a doubled tag, a missing close, an extra close, a missing tag. | Fails: `keep tag count: expected 0 to be 1`. | Row R31 and the partial of `714893dc`. |
| C8 | `chibi render: look class, style order, fonts, theme` | The document body tag is `<body class="look-chibi-quest">`. One `data-look` style comes after the classic CSS. It holds the 9 chibi faces (exact lines) and then `chibiCss`, and nothing else. 26 faces in order (17 classic, 9 chibi), all in `PRINT_KIT.fonts`. The classic CSS holds the chibi theme and not the Quest or Origins colors. | Fails: body tag is `<body>`. | `CHIBI_QUEST_FONT_FACES`, `CHIBI_QUEST_THEME`, `lookStyle` and `bodyTag` of `workbook-document-wrapper.ts`. |
| C9 | `chibi render: app step names` | The 13 step titles of the chibi look, in order. The classic titles stay and step 3 is "Read the Article". | Fails: titles are the classic ones. | The `{{#if chibi_quest}}` lines of the partials at `d9a83b24`. |
| C10 | `render: an explicit look wins over the series name` | Origins 3.2 with `look: chibi-quest` renders chibi (body class, keep, 26 faces, "First Reading"). Quest 6.2 with `look: classic` renders classic. | Fails: body tag is `<body>`. | Orchestrator decision 3. |
| C11 | `classic render: no chibi trace` | CONTROL. Five classic series print with no chibi class, style, keep tag, hero row, token, or font. Plain body tag, 2 head styles, 17 faces, step 3 "Read the Article". Planted traces are found. | Passes. It guards the port. | Scope note section 4. |
| C12 | `lesson print has no preface and no table of contents` | CONTROL. Classic and chibi documents hold no `section-toc`, `toc-list`, preface class, or preface title outside the styles. Planted traces are found. | Passes. It records decision 1. | Scope note section 3.5. |
| C13 | `look selection: printLookOf takes the series name and an explicit look wins` | `printLookOf` is exported by `render.ts`. 11 series give `chibi-quest`, 5 give `classic`. An explicit `look` wins in both directions. "Adventure 7.3" is classic. | Fails: `printLookOf` is not a function. | `CHIBI_QUEST_BOOKS` of `lib/look.ts` at `d9a83b24`. |

### `__tests__/kit-guard.test.ts` (3 new tests, 1 changed)

| Id | Test name | Rule | Today |
|----|-----------|------|-------|
| G1 | `accepts the generated kit` (changed) | 29 woff2 files, of which 9 are Fredoka, Mitr, or Quicksand; 9 OFL texts | Fails: 20 woff2 files. |
| G2 | `refuses a script tag, an event handler, or an external URL in a partial` | For each of the 15 partials: a harmless addition is accepted; a script tag, an event handler, and an external URL each throw | Fails: `PRINT_KIT.partials` is empty. |
| G3 | `refuses an external resource in the chibi CSS` | A harmless addition is accepted; `@import`, `url(https://…)`, and `url(//…)` throw | Fails: `PRINT_KIT.chibiCss` is undefined. |
| G4 | `refuses a kit with a missing partial` | For each of the 15 names, removing it throws a message that holds "missing" and the name. An empty partial map throws. | Fails: `PRINT_KIT.partials` has 0 entries. |

The 3 old `kit-guard.test.ts` tests (script tag, external URL, font allowlist) and the `render.test.ts` tests pass today.

## Numbers checked against Workbooks at `d9a83b24`

| Number | Value | Result |
|--------|-------|--------|
| Partials | 13 primary and 2 shared, 15 in all | Matches scope note 3.2. |
| woff2 files | 29 (20 classic and 9 chibi) | Matches. `OFL-*.txt`: 9 files. The kit font list holds 38 names. |
| Chibi font faces in the document | 9, so 26 with the 17 classic | Matches scope note 3.4. |
| Chibi books | 11: `quest-5`, `quest-6.1`, `quest-6.2`, `adventure-7.1`, `7.2`, `8.1`, `8.2`, `8.3`, `9.1`, `9.2`, `9.3` | Scope note 3.4 says "Adventure 7.1 to 9.3". There is no Adventure 7.3. The scope note is not edited in this commit. Task 1.2 must list the 11 names. |
| Template shell | The shell holds its own `<head>`, `<style>`, and `<body>`. The render nests it in `lesson-0`. | The document body tag is the first `<body` tag. The tests use the head up to the first `</head>`. |

## Simulated implementation

The production code does not exist yet. To prove that the tests can pass, I wrote a temporary patch in the working tree:

- A scratch script built the kit at the pin with `buildKit` and added `partials`, `chibiCss`, and `chibiTheme` (read with `git show` at `d9a83b24`).
- A hand patch of `contracts.ts` (3 paths, 3 kit fields, optional `look`), `kit-guard.ts` (partial checks, chibi CSS check, 15 required names), and `render.ts` (register partials, `lesson_sections`, `chibi_quest`, `look`, `printLookOf`, the second style, the body class, the chibi theme, 9 chibi faces).
- Green run with the patch: the two test files of this commit pass, 20 of 20 tests. The old classic golden test passes at the new pin, so the classic body stays equal to the golden file. The one failure of the print folder is the old `render.test.ts` "template fields" test. It needs the edit that task 1.2 owns.
- I restored the four files with `git checkout --` before the commit. `kit.generated.ts` and `render.ts` are unchanged in this commit.

## Mutations

Each mutation was a temporary edit of the simulated patch. After each run the patch was restored. Each mutation made at least one named test fail.

| Id | Mutation | Failing tests |
|----|----------|---------------|
| m1 | No `white-space: nowrap` on `.badge` | C4 |
| m2 | No `flex-shrink: 0` on `.level-badges` | C4 |
| m3 | `.section-toc` line-height 1.6 | C5 |
| m4 | `padding-bottom` 16mm | C5 |
| m5 | `margin-bottom` 15px | C5 |
| m6 | No `.chibi-step3-keep` rule | C6 |
| m7 | Two keep containers in the markup | C2, C7, C10 |
| m8 | An unbalanced div in step 3 | C7 |
| m9 | Body without the look class | C8, C10 |
| m10 | Chibi style before the classic style | C8 |
| m11 | Classic render with the chibi class | C10, C11 |
| m12 | `printLookOf` ignores the explicit look | C10, C13 |
| m13 | 14 partials | C2, C7, G1, G2, G3, G4 and the old font allowlist test (the simulated guard refuses the kit) |
| m14 | A script tag in a partial passes the guard | G2 |
| m15 | `@import` in `chibiCss` passes the guard | G3 |
| m16 | A missing partial name is accepted | G4 |
| m17 | Chibi font face count 25 | C8, C10 |
| m18 | An event handler in a partial passes the guard | G2 |
| m19 | An external URL in a partial passes the guard | G2 |
| m20 | The schema drops `look` | C3, C10 |
| m21 | The chibi render keeps the series colors | C8 |
| m22 | `chibi_quest` is false | C7, C9, C10 |
| m23 | The series list lacks Adventure 9.3 | C13 |
| m24 | The chibi style holds the CSS twice | C8 |
| m25 | The pin is `714893dc` | C1 |

## Handoff to Green (task 1.2)

- Error messages of the guard: a missing partial names the partial and holds "missing". A script, event handler, or external URL in a partial keeps the words "script", "event handler", and "external URL". A chibi CSS import holds "external".
- `printLookOf` is exported from `render.ts`. It takes the print data (`seriesName`, optional `look`).
- The print data schema (`printLessonSchema`) gets an optional `look` of `classic` or `chibi-quest`.
- The old `render.test.ts` "template fields" test must walk the partials and add `look`, `chibi_quest`, `lesson_sections`, and the `answer_key_*` names.
