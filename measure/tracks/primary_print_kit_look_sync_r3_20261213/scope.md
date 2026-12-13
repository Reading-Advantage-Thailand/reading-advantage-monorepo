# Scope note — Primary print kit look sync, round 3

Track: `primary_print_kit_look_sync_r3_20261213`. Task 1.1. Written 2026-12-13.
Source: Workbooks read only (`git show`, `git log`, `git diff`, `git rev-parse`). No Workbooks file was changed.
Workbooks path: `/home/daniebo/Desktop/Workbooks`. Round 2 scope note: `measure/archive/primary_print_kit_look_sync_20261127/scope.md`.
The full Workbooks commit is `508a40e1f47e43bab2cda8c29310ae5488e0e3ec` (2026-12-13T14:50:41+07:00). Its parent line holds the Red commits `b3109697` (N11 tests) and `09095dd5` (classic digest R30).

## 1. What the Workbooks commit changes

Commit `508a40e1` (track `primary_v2_look_20261020`, phase S9, fix round 3). Four files in `dashboard/`:

| File | Lines (old to new) | Change | Kit path? |
|------|--------------------|--------|-----------|
| `lib/document-wrapper/chibi-quest-styles.ts` | 98-106 to 98-107 | B-4: the comment above `.inline-img-box` names the step 3 keep container and rule B-4. No rule change. | Yes (`chibiStyles`) |
| same | 111-122 to 112-127 | B-4: the comment above `.chibi-hero-row` is new text. `break-inside: avoid` and `page-break-inside: avoid` become `auto` in the `.chibi-hero-row` rule. | Yes |
| same | 133-137 to 133-137 | B-4: the rule `.chibi-hero-row .paragraph` gets `break-inside: auto; page-break-inside: auto`. | Yes |
| `templates/partials/primary/comprehension-check.html` | 42-52 | N11: the divider and the three labels read `score_total`, `score_good`, `score_review` when `chibi_quest` is set. The `{{else}}` branch keeps `5`, `5/5`, `4/5`, `3`. | Yes (`partialsDir`) |
| `lib/template-renderer.ts` | 412-421, 493-518 | N11: `prepareLessonData` sets `score_total` (length of `comprehension_questions`), `score_good` (total minus 1, minimum 0), `score_review` (total minus 2, minimum 0). Only for `look === 'chibi-quest'`. | No |
| `__tests__/fixtures/section-order-hashes.json` | 10 lines | New Workbooks digests of the chibi renders. | No (Workbooks test) |

The classic Workbooks print has no change: the `{{else}}` branch writes the same text as before.

## 2. Which part the kit carries

| Change | In the kit today? | How it enters |
|--------|-------------------|---------------|
| B-4 CSS (3 rules, 2 comments) | No. `kit.generated.ts` holds the `chibiCss` of `d9a83b24`. | Sync at the new pin. `chibiCss` is the output of `getChibiQuestStyles()`. |
| N11 partial text | No. The kit partial holds the fixed text. | Sync at the new pin. |
| N11 context fields (`template-renderer.ts`) | No. The kit does not copy `template-renderer.ts`. The monorepo `render.ts` ports `prepareLessonData` by hand. | Hand port in `render.ts`. |

## 3. The pin moves

- The pin moves from `d9a83b24e981c754364b7fe919456b1e0abad243` to `508a40e1f47e43bab2cda8c29310ae5488e0e3ec`.
- Reason: `508a40e1` changes two kit paths. `latestKitCommit` and `sync-print-kit.ts --check` would report `508a40e1` as newer than `d9a83b24`.
- Workbooks has 132 commits between `d9a83b24` and `508a40e1` (`git log d9a83b24..508a40e1`). Only one of them touches a kit path: `508a40e1`. Check: `git log d9a83b24..508a40e1 -- <the 8 PRINT_KIT_PATHS>` lists one commit.
- The other 131 commits touch Adventure content, Workbooks tests, Workbooks measure files, and `dashboard/lib/print/book-lessons.ts` (8 new print book keys, `adventure-7.1` to `adventure-9.3`). None of them reaches the kit. `book-lessons.ts` is not a kit path.
- Effect on the classic output: none. `template`, `iconsSource`, `utilsSource`, `css`, `fonts`, and the 14 other partials are the same at both commits. In `comprehension-check.html` the classic branch writes the same four strings.
- I proved this with a simulation (section 6): the kit built at `508a40e1` changes 5 lines of `kit.generated.ts` (the header, `chibiCss`, one partial, `commit`, `commitDate`). The font folder does not change. The classic golden test passes.
- The classic golden test (`render.test.ts`, "has a body equal to the Workbooks golden fixture") is the gate.

## 4. Design

### 4.1 Kit

Run the sync script at the new pin. It rewrites `kit.generated.ts` and the font folder (same bytes).
`contracts.ts`, `sync.ts`, and `kit-guard.ts` need no change. The 15 partial names and the 29 woff2 files stay.

### 4.2 Render (`render.ts`)

In `prepareLessonData`, for the chibi look only:

- `score_total`: the number of `lesson.comprehension_questions` (0 when the list is absent: see risk 2).
- `score_good`: `Math.max(score_total - 1, 0)`.
- `score_review`: `Math.max(score_total - 2, 0)`.

For the classic look the three fields stay `undefined`. The partial then writes `5`, `5/5`, `4/5`, and `3`.
No other `render.ts` change. `printLookOf`, the body class, the look style, and the fonts do not change.

### 4.3 Test files of the port (Green)

- `__tests__/render.test.ts`: the "template fields" test allows `score_total`, `score_good`, `score_review`. This Red commit already adds them to the allowed list (the test passes before and after).
- `__tests__/chibi-look.test.ts`: the `PIN` constant is now `508a40e1…`. This Red commit changes it, so the pin test fails today.
- Optional: `apps/primary-advantage/.../print/__tests__/page.test.tsx` mocks `PRINT_KIT_COMMIT` with the old sha. The mock needs no change. Green may update it for consistency.

## 5. Files for task 1.2

- `packages/domain/src/primary-books/print/render.ts` (3 context fields).
- `packages/domain/src/primary-books/print/kit.generated.ts` (regenerated, not edited by hand).
- Command from the repository root: `pnpm --filter @reading-advantage/domain exec tsx scripts/sync-print-kit.ts --commit 508a40e1f47e43bab2cda8c29310ae5488e0e3ec`.
- The script refuses a dirty kit path in either repository. Workbooks has no dirty kit path today (checked with `git status`).

## 6. Simulation and mutations (task 1.1)

The numbers are in `red-tests.md`. I built the kit with `buildKit` at `508a40e1` (read only on Workbooks) and patched `render.ts` with the three fields. Result: all 58 tests of the print folder pass. 30 mutations each make a named test fail. I restored both production files with `git checkout --` before the commit.
My expected classic score block equals the Workbooks classic block digest of `chibi-quest-score-box.test.ts` row R39 (checked once with a scratch script; the repository holds no new hash).

## 7. Risks and open points

| # | Point | Default |
|---|-------|---------|
| 1 | Rule A-1 (keep step 4 with step 5) is not ported. Workbooks does not run it. | Out of scope, as the PM said. |
| 2 | The monorepo schema makes `comprehension_questions` optional. Workbooks reads `.length` of a required list. A print lesson with no list is not specified. | Green uses `?? []`, so the chibi box reads "/ 0". The tests pin the empty list (0) and do not pin the absent list. |
| 3 | B-4 changes CSS only. Paged.js decides the page break. A unit test cannot prove that the step 3 group stays on one page. | The Workbooks fix proves it in a browser. Task 2.1 compares one printed lesson. |
| 4 | The N11 score box has a shorter text for fewer questions. A lesson with 1 or 2 questions prints "Review needed (0 or less)". | This is the Workbooks behaviour (the minimum is 0). The tests pin it. |
| 5 | Between the two pins Workbooks added 8 print book keys. The monorepo catalogue has no Adventure book. | Not a kit change. No action in this card. |
| 6 | Workbooks wrote the N11 tests against `renderMultipleLessons`. The kit renders one lesson. The expected values in the tests come from the Workbooks partial text and the Workbooks formula, not from the kit. | None. |
