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

## 8. Second Workbooks commit f2018d52

Added 2026-12-13 (addendum Red round). The PM found that the card named one Workbooks commit and the Workbooks branch holds a second one.

Commit `f2018d52d2e3be401807fa24cc23b959c4e85545` (2026-12-13T16:00:35+07:00), track `primary_v2_look_20261020`, phase S9 fix round 3. It is a child of `508a40e1` (12 Workbooks commits later). One file, one line:

```
dashboard/lib/template-renderer.ts, line 499
- const scoreTotal = lesson.comprehension_questions.length;
+ const scoreTotal = lesson.comprehension_questions?.length ?? 0;
```

- **What it changes:** a lesson with no `comprehension_questions` list now gives the score total 0. Before, the read threw a TypeError. `score_good` and `score_review` are `Math.max(0 - 1, 0)` and `Math.max(0 - 2, 0)`, so both are 0. The chibi box prints "/ 0", "Excellent (0/0)", "Good (0/0)", "Review needed (0 or less)". The classic print stays at the fixed text.
- **Kit path?** No. `dashboard/lib/template-renderer.ts` is not one of the 8 `PRINT_KIT_PATHS`. `git show --stat f2018d52` lists this one file. The kit sync pin stays at `508a40e1f47e43bab2cda8c29310ae5488e0e3ec`. The pin does not move.
- **Where it lands in the kit:** `render.ts`, `prepareLessonData`, the line `const scoreTotal = lesson.comprehension_questions?.length ?? 0;`. The kit does not copy `template-renderer.ts`, so this is a hand port (see section 2).
- **History in this card:**
  - `4432b443c` (the port) already held `?.length ?? 0`.
  - `118bc0fad` changed the line to `lesson.comprehension_questions!.length`. That is the `508a40e1` Workbooks code before `f2018d52`. An absent list threw a TypeError.
  - `743bd3f21` restored `?.length ?? 0`. Its tests are in `green-r3-remediation.test.ts`, written after the fix.
  - The card had no Red row for `f2018d52` that failed first. The Red row is `chibi-look-f2018d52.test.ts` (rows `R-f2018d52-1` to `R-f2018d52-6`). The proof is in `red-tests.md`, "Addendum: f2018d52".
- **Port SHA rule:** the closeout sends one port SHA that holds both `508a40e1` (the pin and the B-4 and N11 text) and `f2018d52` (the `?? 0` read), and holds both in every later commit up to the closeout head. That commit is `743bd3f21`. `4432b443c` held both first, but `118bc0fad` removed the `f2018d52` read, so `4432b443c` is not a stable port SHA.
- **Fact for the orchestrator:** Risk 2 in section 7 said that the tests do not pin the absent list. That was true at the first Red commit. The rows `R-f2018d52-1`, `-3`, `-5`, and `-6` now pin it.

## 9. Third Workbooks commit f32514b1

Added 2026-12-13 (addendum 2 Red round, PM order 19:30). The Workbooks branch holds a third commit for this card. Task S9.F4 (the score box for few items).

Commit `f32514b1b99f189c485403440a0f8e8c6d7c3d6e` (2026-12-13T19:03:42+07:00), track `primary_v2_look_20261020`, phase S9 task S9.F4. Its parent is `ae8fd0bf07a1fa39a7bbda561585a0ea96423493`. `git show --stat f32514b1` lists three files: the two files below and the Workbooks digest file `dashboard/__tests__/fixtures/section-order-hashes.json` (Workbooks test data, not a kit path).
Source: Workbooks read only (`git show`, `git log`, `git archive`). No Workbooks file changed.

### 9.1 The exact diff

`dashboard/lib/template-renderer.ts` (+6 lines, no deletion):

```
@@ type PreparedLessonData (after score_review)
+  /** Print the score box and the rating strip; the chibi-quest look prints them for 1+ scored items. */
+  score_show: boolean;
+  /** Print the "Good" band; the chibi-quest look omits it for 1 scored item, where it equals "Review needed". */
+  score_show_good: boolean;
@@ prepareLessonData (after score_review: chibiQuest ? Math.max(scoreTotal - 2, 0) : undefined,)
+    score_show: !chibiQuest || scoreTotal > 0,
+    score_show_good: !chibiQuest || scoreTotal > 1,
```

`dashboard/templates/partials/primary/comprehension-check.html` (+4 lines, no deletion). Each new line starts at column 0 (a standalone block tag, so Handlebars removes the whole line):

```
@@ before <div class="score-box mt-4">
+{{#if score_show}}
@@ before the "Good" row
+{{#if score_show_good}}
@@ after the "Good" row
+{{/if}}
@@ after the closing </div> of .performance-check
+{{/if}}
```

### 9.2 What the change does

The rule has two flags. Both read `scoreTotal`, which is the length of `comprehension_questions` (0 when the list is absent or empty: f2018d52).

| Flag | Chibi look | Classic look |
|------|-----------|--------------|
| `score_show` (the box "MY SCORE:" and the whole rating strip) | `scoreTotal > 0` | always `true` |
| `score_show_good` (the "Good" row) | `scoreTotal > 1` | always `true` |

Printed result for the chibi look (the text of the 508a40e1 partial is unchanged):

| Scored items | Box and strip | Divider | Rows |
|--------------|---------------|---------|------|
| 0 or no list | not printed (no "MY SCORE", no strip) | none | none |
| 1 | printed | `/ 1` | `Excellent (1/1)`, `Review needed (0 or less)` (no "Good") |
| 2 | printed | `/ 2` | `Excellent (2/2)`, `Good (1/2)`, `Review needed (0 or less)` |
| 3 | printed | `/ 3` | `Excellent (3/3)`, `Good (2/3)`, `Review needed (1 or less)` |
| 4 | printed | `/ 4` | `Excellent (4/4)`, `Good (3/4)`, `Review needed (2 or less)` |
| 5 | printed | `/ 5` | `Excellent (5/5)`, `Good (4/5)`, `Review needed (3 or less)` |
| 6 | printed | `/ 6` | `Excellent (6/6)`, `Good (5/6)`, `Review needed (4 or less)` |

The thresholds are 0 and 1. Counts 2 and more print what 508a40e1 printed. The three fields `score_total`, `score_good`, and `score_review` keep their values (chibi look only, minimum 0). The `{{else}}` branches keep `5`, `5/5`, `4/5`, and `3`.

Why: with 0 items the 508a40e1 box said "0/0" for three bands. With 1 item the "Good (0/1)" band and the "Review needed (0 or less)" band both covered the score 0 (Workbooks Review A finding R-A1). No printed book has such a lesson: the Workbooks plan says every lesson of the 11 chibi books has 4 scored items (154 of 154).

### 9.3 Where each line lands

| Workbooks line | Kit path? | Lands in |
|----------------|-----------|----------|
| Four lines of `comprehension-check.html` | Yes (`PRINT_KIT_PATHS.partialsDir`, `dashboard/templates/partials/primary/`) | `kit.generated.ts` (`partials["primary/comprehension-check"]`), by the sync script. 4 generated lines change: header, partial, `commit`, `commitDate`. `chibiCss` and the fonts do not change. |
| Six lines of `template-renderer.ts` | No | `render.ts`, `prepareLessonData`: a hand port. |

Hand port, exact (note: the monorepo `render.ts` names the look `look`, and it has no `chibiQuest` variable):

```
score_show: look !== "chibi-quest" || scoreTotal > 0,
score_show_good: look !== "chibi-quest" || scoreTotal > 1,
```

Both fields are set for BOTH looks. The classic look must get `true`. If Green sets the fields for the chibi look only, the classic partial reads `undefined` and prints no score box. The classic golden test catches this.
The monorepo `render.test.ts` "template fields" test lists the fields that the render step supplies. It must also allow `score_show` and `score_show_good` (this Red commit adds them).

### 9.4 The pin moves

The pin moves from `508a40e1f47e43bab2cda8c29310ae5488e0e3ec` to `f32514b1b99f189c485403440a0f8e8c6d7c3d6e`. Reason: `f32514b1` changes one kit path (`templates/partials/primary/comprehension-check.html`). `latestKitCommit` and `sync-print-kit.ts --check` report `f32514b1` as newer than `508a40e1`.

Workbooks commits between `508a40e1` (exclusive) and `f32514b1` (inclusive): 62. `git log 508a40e1..f32514b1 -- <the 8 PRINT_KIT_PATHS>` lists ONE commit: `f32514b1` itself. The other 61 touch Adventure rebuilds, Workbooks tests, judge records, and Workbooks measure files. So no commit between the two pins changes the kit, and the sync at `f32514b1` carries only the S9.F4 partial change. `f2018d52` (not a kit path) is one of the 61 and has no kit effect.
The sync needs a Workbooks kit path with no local change. `git status -- <kit paths>` in Workbooks was clean, and the sync ran without a refusal.

### 9.5 Does the classic output change?

No, for every lesson and every count, in both repositories. Evidence:

1. Workbooks, throwaway copies (`git archive` of `dashboard/` at `f32514b1^` = `ae8fd0bf` and at `f32514b1`, with the Workbooks `node_modules` and content linked read only). A temporary test rendered 54 documents with `renderMultipleLessons` and the Workbooks code of each commit:
   - 15 real classic lessons (Quest 4, Origins 2, Origins 3.1, Origins 3.2, Adventures 1.0: lessons 1 to 3 of each), type `primary` and type `secondary` (30 documents). Each of these lessons has 4 questions.
   - A synthetic lesson (Adventure 9.3 lesson 1) with 0, 1, 2, 3, 4, 5, 6 and no list of questions: 8 counts in the classic `primary` print and in the classic `secondary` print (16 documents), and in the chibi look (8 documents).
   - Result: all 46 classic documents are byte-identical before and after. In the chibi look, only the counts 0 and "no list" (the whole box and strip is gone) and 1 (the "Good (0/1)" row is gone) differ. Counts 2 to 6 are byte-identical in the chibi look too.
2. The Workbooks digest file: `git show f32514b1 -- section-order-hashes.json` changes 3 lines. All 3 are `*/chibi-quest` keys (SPARSE, ABSENT, LEGACY: lessons with few items). Every `primary` and `secondary` key keeps its digest.
3. The Workbooks tests `section-order-regression.test.ts` and `chibi-quest-score-box.test.ts` at `f32514b1`: 2 files, 48 tests pass (including R39 and R43, the classic score block digests).
4. Monorepo: with the kit at `f32514b1` and the hand port, the classic golden test ("has a body equal to the Workbooks golden fixture") passes unchanged. See red-tests.md, Addendum 2.

So the classic golden stays byte-identical. A classic lesson with a normal count (4 or 5) does not change. A classic lesson with a few-item count does not change either, because both flags are `true` for the classic look. No STOP condition applies.
No real lesson has a few-item count: all 154 chibi lessons have 4 items (Workbooks R40). The three real lessons that task 2.1 compared have 4 items each.

### 9.6 Effect on the older rows of this card (conflict, with a default)

The PM order said that the rows of f2018d52 and 508a40e1 must still pass after the port. For the chibi look with 0 items and with 1 item this cannot hold. `f32514b1` replaces the 508a40e1 result for these counts:

| Old row | Old expected text | Text at f32514b1 |
|---------|-------------------|------------------|
| `chibi-look-r3.test.ts` N11 chibi 0 scored items | `/ 0`, `Excellent (0/0)`, `Good (0/0)`, `Review needed (0 or less)` | no box, no strip |
| `chibi-look-r3.test.ts` N11 chibi 1 scored items | `Good (0/1)` present | no "Good" row |
| `chibi-look-f2018d52.test.ts` R-f2018d52-1, -2, -5 (chibi part) | `/ 0` block (absent list, empty list) | no box, no strip |
| `green-r3-remediation.test.ts` "prints zero chibi bands ... when questions are absent" (chibi part) | `/ 0` block | no box, no strip |

Default applied (no PM wait): this Red commit updates these rows to the f32514b1 text, so they fail today and pass after the port. Green cannot edit tests. The 0-item and 1-item rows are now in `chibi-look-f32514b1.test.ts`. The edits are listed in red-tests.md, Addendum 2. If the PM prefers to keep the 508a40e1 text for these counts, the order is wrong: the Workbooks code at `f32514b1` prints no box for 0 items.
The rows R-f2018d52-3, -4, -6 (classic, fields) and the classic parts of -5 stay unchanged and pass after the port.
