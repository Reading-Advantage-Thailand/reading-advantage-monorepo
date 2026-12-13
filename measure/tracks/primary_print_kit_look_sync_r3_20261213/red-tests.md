# Red tests — Primary print kit look sync, round 3, task 1.1

Track: `primary_print_kit_look_sync_r3_20261213`. Written 2026-12-13. phase_base_sha = role_base_sha = `988d0ad18d057091ba2b68f8e8088331f75722e4`.
Source of every expected value: the Workbooks diff of `508a40e1f47e43bab2cda8c29310ae5488e0e3ec` and the Workbooks files at that commit (read only). No expected value comes from a run of the code under test.
Cross-check: the classic score block that the tests expect equals the Workbooks classic block digest of `chibi-quest-score-box.test.ts` row R39 (scratch check; the repository holds no new hash).

## Red command

```
pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print
```

Run through `heavy-run.sh -c`. Exit code: 1. Result: 4 test files (2 failed, 2 passed). 58 tests: 16 failed, 42 passed.
Lint: `pnpm --filter @reading-advantage/domain exec eslint` on the 3 changed test files, exit 0. Types: `pnpm --filter @reading-advantage/domain exec tsc --noEmit`, exit 0.
The tests need no new export. They read the kit and call `renderPrintLesson`. They fail at run time on kit content and on printed text.

## Tests of `__tests__/chibi-look-r3.test.ts` (new, 26 tests)

| Id | Test name (start) | Rule | Today | Source of the expected value |
|----|-------------------|------|-------|------------------------------|
| K1 | `kit is pinned at the Workbooks commit 508a40e1` | `PRINT_KIT.commit` is `508a40e1f47e43bab2cda8c29310ae5488e0e3ec`; `commitDate` is `2026-12-13T14:50:41+07:00`; line 2 of `kit.generated.ts` is `// Source: <repo> at <sha> (<date>).` | Fails: the commit is `d9a83b24…`. | `git rev-parse 508a40e1`; `git show -s --format=%cI`. |
| B1 | `B-4 rules: .chibi-hero-row and its .paragraph …` | `.look-chibi-quest .chibi-hero-row` has the 6 declarations, ending in `break-inside: auto; page-break-inside: auto`. `.look-chibi-quest .chibi-hero-row .paragraph` has 5 declarations, ending in the same two. 3 controls (old value, dropped declaration, wrong selector). | Fails: the row holds `break-inside: avoid; page-break-inside: avoid`. | Diff of `508a40e1`, `chibi-quest-styles.ts`. |
| B2 | `B-4 comments: …` | The kit holds the two new comment blocks word for word. `(fix round 3, rule B-4)` occurs twice. The old text ("Residual risk (F29)", "The row keeps picture, caption, and first paragraph together") is gone. | Fails: the kit holds the old comments. | Same diff. |
| B3 | `B-4 control: the rest of the step 3 group keeps its rules …` | CONTROL. Keep container, step header, QR box, marking key, inline picture, article image area, and hero image rules keep their exact declarations. The classic template keeps `.paragraph { break-inside: avoid; page-break-inside: avoid; }` and holds no chibi rule. | Passes. | Rules that the commit does not change (Workbooks file at `508a40e1`). |
| B4 | `B-4 render: the chibi look style holds the splitting hero row rules and the classic render holds none` | The `<style data-look="chibi-quest">` block of a Quest 6.2 render holds the B-4 rules and the row comment. The classic render has no `chibi-hero-row`, no `rule B-4`, and keeps its `.paragraph` rule. | Fails: the block holds `avoid`. | Same diff. |
| B5 | `B-4 control: step 3 keeps one keep container …` | CONTROL. One `chibi-step3-keep` container holds the header, the QR box, the key, and the hero row, in this order. The classic print has none. | Passes. | Round 2 markup (`714893dc`, unchanged by `508a40e1`). |
| P1 | `N11 partial: comprehension-check prints the total …` | The kit partial holds the 4 new lines once each (exact text, with the `{{#if chibi_quest}}` branches). The 4 old lines are gone. The `{{else}}` branches keep `5`, `5/5`, `4/5`, `3`. | Fails: the divider line is not in the partial. | Diff of `comprehension-check.html`. |
| N1 | `N11 chibi 4 questions: …` | Quest 6.2 with 4 questions prints `/ 4`, `Excellent (4/4)`, `Good (3/4)`, `Review needed (2 or less)`, 4 question boxes, and the exact collapsed score block. No `/ 5`, `(5/5)`, `(4/5)`, `3 or less` remain. | Fails: divider is `/ 5`. | PM order; `comprehension-check.html`; formula of `template-renderer.ts`. |
| N2 | `N11 chibi, the lesson of the fixture (4 questions) …` | The unchanged fixture lesson (4 questions), printed in the chibi look, prints the 4-question block. | Fails: block holds `/ 5`. | Same. |
| N3 | `N11 chibi N scored items` for N = 0, 1, 2, 3, 5, 6 | Divider, 3 labels, question box count, and block for each N. Literal table: 0 gives `/ 0`, `Excellent (0/0)`, `Good (0/0)`, `Review needed (0 or less)`; 1 gives `Good (0/1)`, `Review needed (0 or less)`; 2 gives `Good (1/2)`, `Review needed (0 or less)`; 3 gives `Good (2/3)`, `Review needed (1 or less)`; 5 gives the fixed text; 6 gives `Good (5/6)`, `Review needed (4 or less)`. | Fails for 0, 1, 2, 3, 6 (divider `/ 5`). N = 5 PASSES today: it is a CONTROL (a lesson with 5 items prints what it prints today) and it fails when the total is fixed at 4. | `Math.max(total - 1, 0)` and `Math.max(total - 2, 0)` of `template-renderer.ts`; Workbooks R38 uses 3, 4, 5, 6. |
| N4 | `N11 chibi: the 11 chibi series …` | Each of the 11 chibi series prints `/ 3` and the 3-question labels. | Fails: `Quest 5: expected ['/ 5'] to equal ['/ 3']`. | Same. |
| N5 | `N11 explicit look: …` | `look: "chibi-quest"` on Origins 3.2 with 3 questions prints the 3-question block. `look: "classic"` on Quest 6.2 prints the fixed block. | Fails: block holds `/ 5`. | Same; round 2 decision on `look`. |
| N6 | `N11 no state between renders: …` | Renders in the order chibi 3, chibi 6, classic 3, chibi 3, chibi 4 print the right block each time. | Fails: first block holds `/ 5`. | Same. |
| C1 | `N11 classic Origins 3.2 with N scored items` for N = 0, 1, 3, 4, 5, 6 | CONTROL. The classic look prints `/ 5`, `Excellent (5/5)`, `Good (4/5)`, `Review needed (3 or less)` for every count. | Passes (6 tests). | The `{{else}}` branches; the classic block digest of Workbooks R39. |
| C2 | `N11 classic: the 5 series with print data …` | CONTROL. Origins 1, 2, 3.1, 3.2 and Quest 4 keep the fixed block, with 4 and 3 questions, and the unchanged fixture. | Passes. | Same. |
| C3 | `N11 classic: the score fields are not in the classic document at all` | CONTROL. No `score_total` and no `{{` in the classic document. | Passes. | Same. |

## Tests of existing files that this commit changes

| Id | File and test | Change | Today |
|----|---------------|--------|-------|
| K0 | `chibi-look.test.ts` "kit is pinned at the Workbooks commit of the port" | `PIN` is now `508a40e1f47e43bab2cda8c29310ae5488e0e3ec` (round 2 pinned `d9a83b24…`). | Fails: the kit commit is `d9a83b24…`. |
| T1 | `render.test.ts` "gives the template only fields …" | The derived list also allows `score_total`, `score_good`, `score_review`. | Passes today and after the port. Without the edit it would fail after the port. |

The classic golden test (`render.test.ts`, "has a body equal to the Workbooks golden fixture") is unchanged and passes today. It is the classic gate.

## Failing tests today (16)

K1, K0, B1, B2, B4, P1, N1, N2, N3 (0, 1, 2, 3, 6), N4, N5, N6.
Passing controls (42 of 58 tests): B3, B5, N3 (5), C1 (6 tests), C2, C3, the classic golden test, and all other old tests.

## Simulated implementation

I wrote a temporary local patch and removed it before the commit:

- `kit.generated.ts`: built with `buildKit(<Workbooks>, "508a40e1")` and `writeKit` from `sync.ts`. The diff against HEAD is 5 lines: the header, `chibiCss`, the comprehension-check partial, `commit`, and `commitDate`. The font folder did not change.
- `render.ts`: 3 context fields in `prepareLessonData` (`score_total`, `score_good`, `score_review`; chibi look only; minimum 0).
- Green run: 4 files, 58 of 58 tests pass. The classic golden test passes at the new pin.
- `git checkout -- render.ts kit.generated.ts` restored both files. They are not in the commit.

## Mutations

Each mutation was a temporary edit of the simulated patch. Each makes at least one named test fail. No survivor remains (the first run had one survivor, n5; I closed it with the 0-question test N3 (0)).

| Id | Mutation | Failing tests |
|----|----------|---------------|
| b1 | `.chibi-hero-row` `break-inside` back to `avoid` | B1, B4 |
| b2 | `.chibi-hero-row` `page-break-inside` back to `avoid` | B1, B4 |
| b3 | `.chibi-hero-row .paragraph` override dropped | B1, B4 |
| b4 | `.chibi-hero-row .paragraph` selector without `.look-chibi-quest` | B1, B4 |
| b5 | `.chibi-step3-keep` rule changed to `auto` | B3, round 2 "keep container CSS" |
| b6 | classic `.paragraph` rule changed to `auto` (B-4 applied to the classic look) | B3, B4, classic golden test |
| b7 | row comment not updated (rules only) | B2, B4 |
| b8 | `.inline-img-box` rule changed to `auto` | B3 |
| b9 | `float: none` dropped from the hero row | B1, B4 |
| b10 | hero row grid columns changed | B1, B4 |
| b11 | pin stays at `d9a83b24` | K0, K1 |
| b12 | step header `break-after` rule dropped | B3, round 2 "keep container CSS" |
| n1 | total fixed at 4 | N3 (0, 1, 2, 3, 5, 6), N4, N5, N6 |
| n2 | Good band off by one (total - 2) | N1, N2, N3 (2, 3, 5, 6), N4, N5, N6 |
| n3 | Review band off by one (total - 1) | N1, N2, N3 (2, 3, 5, 6), N4, N5, N6 |
| n4 | Review band three below the total | N1, N2, N3 (3, 5, 6), N4, N5, N6 |
| n5 | no clamp at 0 on the Good band | N3 (0) |
| n6 | no clamp at 0 on the Review band | N3 (0, 1) |
| n7 | total counts one extra | N1, N2, N3 (all), N4, N5, N6 |
| n8 | total capped at 4 | N3 (5, 6), N6 |
| n9 | total read from the vocabulary list | N1, N2, N3 (all), N4, N5, N6 |
| n10 | total cached between renders | N3 (0, 1, 2, 3, 5, 6), N4, N5, N6 |
| n11 | N11 applied to the classic look (fields always set, classic branch dropped) | C1 (0, 1, 3, 4, 6), C2, C3, N5, N6, P1, classic golden test |
| n12 | divider stays `/ 5` in the chibi look | N1, N2, N3 (0, 1, 2, 3, 6), N4, N5, N6, P1 |
| n13 | Excellent label ends in the fixed `/5` | N1, N2, N3 (0, 1, 2, 3, 6), N4, N5, N6, P1 |
| n14 | Good label uses the review count | N1, N2, N3 (2, 3, 5, 6), N4, N5, N6, P1 |
| n15 | Review label uses the Good count | N1, N2, N3 (2, 3, 5, 6), N4, N5, N6, P1 |
| n16 | `chibi_quest` false for an explicit look on an Origins series | N5, round 2 "explicit look wins" |
| n17 | classic Good label changed to `4/6` | C1 (all 6), C2, N5, N6, P1, classic golden test |
| n18 | `score_total` always undefined | N1, N2, N3 (0, 1, 2, 3, 5, 6), N4, N5, N6 |

## What Green must provide

No new export, no new file, no schema change.

- `render.ts`: `prepareLessonData` sets `score_total`, `score_good`, `score_review` for the chibi look only. The three fields stay `undefined` for the classic look. `score_total` is the length of `lesson.comprehension_questions` (an absent list counts as 0). `score_good` is `Math.max(total - 1, 0)`. `score_review` is `Math.max(total - 2, 0)`.
- `kit.generated.ts`: regenerate with `pnpm --filter @reading-advantage/domain exec tsx scripts/sync-print-kit.ts --commit 508a40e1f47e43bab2cda8c29310ae5488e0e3ec` (repository root). Do not edit by hand.
- Do not edit the tests of this commit.
- Optional: the `PRINT_KIT_COMMIT` mock in `apps/primary-advantage/.../print/__tests__/page.test.tsx` holds the old sha. It is a mock value.

## Addendum: f2018d52

Added 2026-12-13 (addendum Red round, session "Red · P1 T1.1 · primary_print_kit_look_sync_r3 · r2"). `phase_base_sha` 988d0ad18d057091ba2b68f8e8088331f75722e4. `role_base_sha` dba9c9b7ea6cd326384d223cf4fc7d538c2db090.

The PM ordered a Red row for the second Workbooks commit `f2018d52` (one line in `dashboard/lib/template-renderer.ts`). The scope note, section 8, holds the diff. `f2018d52` is not on a kit path. The pin stays at `508a40e1`.

### The new test file

`packages/domain/src/primary-books/print/__tests__/chibi-look-f2018d52.test.ts`. No existing test file changed. No production file changed. Expected values come from the Workbooks diff of `f2018d52`, the `508a40e1` partial (chibi branch), and the kit partial of `4432b443c^` (classic branch). None comes from a run of the code under test.

| Row | What it pins |
|-----|--------------|
| R-f2018d52-1 | Chibi look, absent list: no throw, "/ 0", "Excellent (0/0)", "Good (0/0)", "Review needed (0 or less)", whole score block equal to the expected text. |
| R-f2018d52-2 | The same for an empty list. |
| R-f2018d52-3 | Classic look, absent list: no throw, score block equal to the classic fixed text ("/ 5", "5/5", "4/5", "3 or less"), no "/ 0". |
| R-f2018d52-4 | The same for an empty list. |
| R-f2018d52-5 | Explicit `look` equals the series name result for the absent list and the empty list, for both looks. |
| R-f2018d52-6 | With the kit template replaced by `{{score_total}}\|{{score_good}}\|{{score_review}}`: the chibi look gives `0\|0\|0` (series name and explicit look). The classic look gives `\|\|` (the fields stay unset). Absent list and empty list. |

### Proof that the row fails first

Control at HEAD (`dba9c9b7e`, the fix is present). Command from the repository root:

```
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print/__tests__/chibi-look-f2018d52.test.ts'
```

Outcome: exit 0, 1 file, 6 of 6 tests pass.

Failing run at `118bc0fad`. I made a detached worktree with `git worktree add --detach /home/daniebo/Desktop/rama-worktrees/print-r3-red-f2018 118bc0fad`. I copied only the new test file in. I linked the `node_modules` of the main checkout (root and `packages/domain`) into the worktree. I ran the same test file with the vitest binary of the main checkout, with the working directory `<worktree>/packages/domain`, through `heavy-run.sh`.

Outcome: 4 failed, 2 passed. Each failure has the same text:

```
TypeError: Cannot read properties of undefined (reading 'length')
 ❯ prepareLessonData src/primary-books/print/render.ts:157:54
    const scoreTotal = lesson.comprehension_questions!.length;
```

- FAIL R-f2018d52-1 (chibi look, absent list)
- FAIL R-f2018d52-3 (classic look, absent list)
- FAIL R-f2018d52-5 (explicit look, absent list)
- FAIL R-f2018d52-6 (score fields, absent list)
- PASS R-f2018d52-2 and R-f2018d52-4 (empty list). The empty list never threw at `118bc0fad`. These two rows are controls that the empty list keeps total 0.

The worktree was removed with `git worktree remove` (no `--force`) and `git worktree prune`. `git worktree list` has no entry for it.

### Mutations at HEAD

I put the `render.ts` of HEAD in the throwaway worktree and applied one change at a time. Each run used the same command. I restored the file after the last run. The main checkout was not touched.

| # | Mutation | Failing rows |
|---|----------|--------------|
| m1 | absent list throws (`comprehension_questions!.length`) | R-f2018d52-1, 3, 5, 6 |
| m2 | absent list counts as 5 (`?? 5`) | R-f2018d52-1, 5, 6 |
| m3 | empty list counts as 5 (`\|\| 5`) | R-f2018d52-1, 2, 5, 6 |
| m4 | classic look score fields set (the `look === "chibi-quest"` spread removed) | R-f2018d52-6 |
| m5 | empty total shown as "/ 1" (`Math.max(length, 1)`) | R-f2018d52-1, 2, 5, 6 |

m4 changes no printed text, because the classic branch of the partial ignores the three fields. Only row 6 (the replaced template) can see it. The older test `classic-score-context.test.ts` also fails for m4 by design.

### Lint and types

- `pnpm --filter @reading-advantage/domain exec eslint <the new file>`: exit 0.
- `pnpm --filter @reading-advantage/domain exec tsc --noEmit`: exit 0.

### The port SHA rule

The closeout sends one port SHA that holds both `508a40e1` and `f2018d52`. `743bd3f21` is the first commit from which both stay held up to HEAD. `4432b443c` held both first, but `118bc0fad` removed the `f2018d52` read.
