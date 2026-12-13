# Print check: chibi lessons with a score box (task 2.1)

Track: `primary_print_kit_look_sync_r3_20261213`. Date: 2026-12-13. Monorepo HEAD at the start: `738c2aedd` (port commit `4432b443c`). Workbooks pin: `508a40e1f47e43bab2cda8c29310ae5488e0e3ec`.

## Result

The monorepo print kit prints the 3 real lessons and the 2 synthetic variants like Workbooks at the pin. The 5 bodies are equal. The chibi look CSS is equal. The B-4 rules are equal. The score box text is equal and it reads the question count of the lesson. The PDF files have the same text on every page. No difference of a not-allowed class.

| Check | Result |
|-------|--------|
| Body, whitespace normalized, QR reduced to its pixel width | Equal in all 5 documents |
| Body tag | `<body class="look-chibi-quest">` in both, in all 5 |
| Look CSS of `<style data-look="chibi-quest">`, without the font face lines | Equal in all 5 (16426 characters each) |
| Font face lines of that style block | 9 and 9. Equal except the `src` (allowed) |
| Classic print CSS blocks | Equal in all 5 after whitespace normalization and `src` masking |
| B-4: `.look-chibi-quest .chibi-hero-row` and `.look-chibi-quest .chibi-hero-row .paragraph` | Both rules hold `break-inside: auto; page-break-inside: auto;` in the kit and in Workbooks |
| Score box text | Equal. N equals the question count of the lesson (table below) |
| `.chibi-step3-keep` containers | 1 and 1 in all 5 |
| Div balance of the step 3 section | Opens equal closes, lowest depth 0, final depth 0, in both (28 to 32 opens by lesson) |
| Div balance of the body | Equal in kit and Workbooks, in all 5 (for example Quest 6.2 lesson 5: 319 and 319) |
| Sections in the document | 15 and 15 in all 5 |
| PDF page count (Chrome, A4, plain print) | Equal in all 5 (table below) |
| PDF text per page (`pdftotext -layout`) | Equal on every page of all 5 |
| PDF page images at 50 dpi | 2 pages in each lesson differ: the 2 QR code boxes. All other pages are byte-equal |
| Step 3 group on one page | Yes in the kit and yes in Workbooks, in all 5 (see "Step 3 group") |

## Lessons

Every lesson of the 11 chibi books (Quest 5, 6.1, 6.2, Adventure 7.1 to 9.3) has 4 comprehension questions. I read all 154 `_workbook.json` files at the pin (11 books of 14 lessons). No chibi lesson has another count. So the real lessons all have a count of 4. I added two synthetic variants of Quest 6.2 lesson 5 to test another count. They are not Workbooks lessons.

| Name | Lesson | Questions | Real or synthetic |
|------|--------|----------:|-------------------|
| `q6-2-5` | Quest 6.2, lesson 5, "Ben, Meet Me at Ten" (`q6-2/5`) | 4 | Real (the lesson of round 2) |
| `q5-1` | Quest 5, lesson 1, "Our Family Page" (`q5/1`) | 4 | Real |
| `a9-3-14` | Adventure 9.3, lesson 14, "My Bag for Monday" (`a9-3/14`) | 4 | Real |
| `syn-n3` | `q6-2-5` without its question 4 and answer 4 | 3 | Synthetic |
| `syn-n6` | `q6-2-5` with copies of questions 1 and 2 added as 5 and 6 (and their answers) | 6 | Synthetic |

The print data of each lesson holds the lesson JSON as the project file holds it, the series name, the CEFR level, the lesson number, and the pin. The series name is "Quest 6.2", "Quest 5", and "Adventure 9.3". `printLookOf` gives `chibi-quest` for all 3 (no `look` field in the print data).

## Score box

The text comes from `<span class="score-divider">` and the three `<div class="perf-option">` of the body. The kit and Workbooks write the same text.

| Name | Questions | Divider | Excellent | Good | Review needed |
|------|----------:|---------|-----------|------|---------------|
| `q6-2-5` | 4 | `/ 4` | `Excellent (4/4)` | `Good (3/4)` | `Review needed (2 or less)` |
| `q5-1` | 4 | `/ 4` | `Excellent (4/4)` | `Good (3/4)` | `Review needed (2 or less)` |
| `a9-3-14` | 4 | `/ 4` | `Excellent (4/4)` | `Good (3/4)` | `Review needed (2 or less)` |
| `syn-n3` | 3 | `/ 3` | `Excellent (3/3)` | `Good (2/3)` | `Review needed (1 or less)` |
| `syn-n6` | 6 | `/ 6` | `Excellent (6/6)` | `Good (5/6)` | `Review needed (4 or less)` |

The PDF text confirms it. The score box is on page 8, 7, 9, 7, and 8 (in the order of the table). In both PDF files the page shows "MY SCORE: / N" and the three labels above.

## PDF files

Plain Chrome print, A4, `emulateMedia print`, `preferCSSPageSize`, `printBackground`. The Paged.js script is removed from the Workbooks copy.

| Name | Pages (kit / Workbooks) | Text equal pages | Byte-equal page images | Pages that differ |
|------|------------------------|-----------------:|-----------------------:|-------------------|
| `q6-2-5` | 15 / 15 | 15 of 15 | 13 of 15 | 4, 12 |
| `q5-1` | 14 / 14 | 14 of 14 | 12 of 14 | 3, 11 |
| `a9-3-14` | 16 / 16 | 16 of 16 | 14 of 16 | 4, 13 |
| `syn-n3` | 14 / 14 | 14 of 14 | 12 of 14 | 4, 11 |
| `syn-n6` | 15 / 15 | 15 of 15 | 13 of 15 | 4, 12 |

What differs on those pages (`PIL ImageChops.difference` at 50 dpi):

- The first page that differs in each lesson: a 36 by 36 pixel box at the place of the step 3 QR code ("SCAN TO READ IN THE APP").
- The second page that differs: a 40 by 39 pixel box at the place of the QR code of "Step 2: type and get AI feedback" in the writing section. I looked at a crop of `q6-2-5` page 12 from both files: the layout, the text, and the box are the same. Only the QR pattern differs.

The cause is the QR library: the kit uses `qrcode` and Workbooks uses `qrcode-generator`. They pick another mask. The QR codes have the same pixel width. The PDF files differ by 12 to 139 bytes in size for the same reason.

## Step 3 group

The B-4 purpose: the step 3 group stays on one page. The group is the `.chibi-step3-keep` container. It holds the step header, the QR box, the marking legend, and the hero row (the hero picture and paragraph 1). The paragraphs after it flow on as usual. They run to the next page, or the page after it. That is correct.

| Name | Group first text ("3 First Reading") on page | Group last text on page | Group on one page, kit | Group on one page, Workbooks |
|------|----------------------------------------------|-------------------------|------------------------|------------------------------|
| `q6-2-5` | 4 | 4 ("Shall we go to the park?") | Yes | Yes |
| `q5-1` | 3 | 3 ("the tallest person in our family.") | Yes | Yes |
| `a9-3-14` | 4 | 4 ("she went back to the kitchen.") | Yes | Yes |
| `syn-n3` | 4 | 4 | Yes | Yes |
| `syn-n6` | 4 | 4 | Yes | Yes |

Method: the text of the container comes from the kit HTML. The page numbers come from `pdftotext` of each page (letters folded). For `q5-1` the last words wrap, so I checked the pages with `grep`: both words are on page 3 in both PDF files. I looked at page 4 of `q6-2-5` and page 3 of `q5-1` of the kit PDF. Header, QR box, legend, hero picture, and paragraph 1 sit on that one page. The rest of the step 3 section (paragraph 2 on) starts on the same page and ends on the next page or two pages on.

## Allowed differences

| # | Difference | Class |
|---|------------|-------|
| 1 | QR code data URLs (2 codes in each document). Another mask. Reduced to the pixel width, they are equal | Allowed |
| 2 | Font face `src` in the chibi style block and in the classic style block: kit `/print-fonts/<file>.woff2`, Workbooks data URL | Allowed (by design) |
| 3 | The head script: the kit has the print bridge, Workbooks has the unpkg Paged.js script | Allowed (by design, outside the body) |
| 4 | Document length: the kit is 242099 to 246947 bytes with URL fonts. Workbooks is 1038827 to 1044300 bytes with data URL fonts | Allowed (same cause as 2) |
| 5 | QR code pixels in the PDF files (2 pages in each lesson) | Allowed (same cause as 1) |

There is no difference of a not-allowed class.

## Method

1. Scratch copy: `git -C Workbooks archive 508a40e1… dashboard primary/quest-6.2-a1 primary/quest-5-a1 primary/adventure-9.3-a2 | tar -x -C /tmp/opencode/pk3-cmp`. `dashboard/node_modules` links to the Workbooks `node_modules` (read only). Workbooks was not written. Its `node_modules` match the Workbooks head lockfile, not the pin lockfile.
2. Print data: a Python script reads the project lesson JSON and `project.json` from the scratch copy. It writes `{ seriesName, seriesLevel, lessonNumber, packageKey, lesson, workbooksCommit }`. The two synthetic files change `comprehension_questions` and `mc_answers` of `q6-2-5` only.
3. Workbooks render: `lessonDocument(lesson, number, name, level, { answerKey: false, look: 'chibi-quest' })` from `dashboard/lib/print/print-export.ts` at the pin. It calls `renderMultipleLessons` and `wrapSingleLessonDocument`.
4. Kit render: `printLessonSchema.parse` on the print data, then `renderPrintLesson({ printLesson })` from `packages/domain/src/primary-books/print/render.ts` at `738c2aedd` (kit commit `508a40e1…`).
5. Compare (`cmp.mjs`): `<body` to `</body>`, whitespace collapsed, each QR data URL reduced to the `width` of its SVG, as in `render.test.ts`. Head: each `<style>` block compared with whitespace collapsed; font face lines split off, and `src: url(...)` masked. The two B-4 rules and the score box text come from the CSS and the body.
6. PDF (`pdf.mjs`): system Chrome through Playwright from the Workbooks `node_modules`. The kit file is a temporary copy in which `/print-fonts/` points at `apps/primary-advantage/public/print-fonts/` and the `/api/files` pictures point at `file://…/Workbooks/content/primary/`. The Workbooks copy has the Paged.js script removed and the same picture rewrite. Checks: `pdfinfo`, `pdftotext -layout` per page, `pdftoppm -r 50` per page (byte compare), and `PIL ImageChops.difference` for the pages that differ.

Every node command ran through `heavy-run.sh -c '<command>'` with `HEAVY_MEMORY_MAX=14G`.

```
cd /tmp/opencode/pk3-cmp/dashboard && ./node_modules/.bin/tsx _pk3.ts      # Workbooks render (5 files)
cd packages/domain && pnpm exec tsx /tmp/opencode/pk3-cmp/scripts/kit.ts   # kit render (5 files)
node /tmp/opencode/pk3-cmp/scripts/cmp.mjs                                 # body, CSS, B-4, score box
node /tmp/opencode/pk3-cmp/scripts/pdf.mjs                                 # PDF files
python3 /tmp/opencode/pk3-cmp/scripts/pdfcmp.py                            # pages, text, images
python3 /tmp/opencode/pk3-cmp/scripts/keep.py                              # step 3 group pages
```

The scratch folder was removed after the check. The HTML and PDF files are not kept in the repository.

## Not verified

- The monorepo print page itself (`/teacher/.../print`) was not opened in a browser. The proof is the `renderPrintLesson` output.
- Paged.js print (the Workbooks `make-lesson-pdfs.ts` way) was not run. Only the plain Chrome print was run.
- 3 real lessons only. The other 151 chibi lessons were not rendered. All 154 have 4 questions. No chibi lesson with another count exists, so the counts 3 and 6 are proved with synthetic variants only.
- A print lesson with no question list was not compared. Since f32514b1 the chibi look prints no score box for it (covered by the f2018d52 and f32514b1 Red rows).
- The pictures render from local files in the PDF. The bucket pictures of the chibi books do not exist yet.
- The Workbooks `node_modules` is the head install, not the pin install.
- Only the first page and the second QR page of each PDF were looked at as images. The other pages are proved equal by text and by byte equality of the page images.

Note (2026-12-13): this record was made at the kit pin 508a40e1; the kit pin is now f32514b1b99f189c485403440a0f8e8c6d7c3d6e; Review A round 5 re-rendered all 154 chibi lessons (4 items each) and the 3- and 6-item variants: byte-identical to the 508a40e1 port, so this record still holds.
