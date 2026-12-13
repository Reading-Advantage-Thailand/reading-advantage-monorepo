# Print check: classic books sweep, round 3 (task 2.2)

Track: `primary_print_kit_look_sync_r3_20261213`. Date: 2026-12-13. Monorepo HEAD at the start: `738c2aedd`. Workbooks pin: `508a40e1f47e43bab2cda8c29310ae5488e0e3ec`. The kit carries the port of Green `4432b443c`. Round 2 record: `measure/archive/primary_print_kit_look_sync_20261127/print-check/classic-sweep.md`.

## Scope

Eight classic lessons, two for each book: Origins 1 (l01, l14), Origins 2 (l01, l11), Origins 3.1 (l01, l03) and Quest 4 (l01, l09). One control: Origins 3.2 lesson 5 against its golden `lesson-05-no-key.html`. The question: does the kit still print the classic books like Workbooks after the B-4 and N11 port? No code changed in this task.

## Result

The kit prints the 8 lessons like Workbooks at the pin. The 8 bodies are equal. The classic print CSS blocks are equal. No difference of a not-allowed class. No finding.

| Book | Lesson (title) | Print data (bytes) | Kit vs Workbooks body | Print CSS blocks equal | Golden |
|------|----------------|-------------------:|-----------------------|------------------------|--------|
| Origins 1 | 1, "Hello, Pip!" (`o1/1`) | 11018 | Equal (74542 characters each) | Yes | None at the pin |
| Origins 1 | 14, "Good Night, Pip" (`o1/14`) | 11399 | Equal (74534) | Yes | None at the pin |
| Origins 2 | 1, "Pip the Curious Puppy Feels" (`o2/1`) | 12227 | Equal (74778) | Yes | None at the pin |
| Origins 2 | 11, "Pip and the Mud" (`o2/11`) | 13978 | Equal (76128) | Yes | None at the pin |
| Origins 3.1 | 1, "My New City Plane Trip" (`o3-1/1`) | 13165 | Equal (76434) | Yes | None at the pin |
| Origins 3.1 | 3, "Lily and Pip's Happy Visit" (`o3-1/3`) | 14625 | Equal (77442) | Yes | None at the pin |
| Quest 4 | 1, "I'm Lily, and I'm Eight" (`q4/1`) | 13352 | Equal (76085) | Yes | None at the pin |
| Quest 4 | 9, "Our Street" (`q4/9`) | 14083 | Equal (76010) | Yes | None at the pin |
| Origins 3.2 (control) | 5, file `p05.json` | not counted | Equal (75680) | Yes | Equal to the golden (see below) |

The lesson choice is the same as in round 2. The print data bytes are the same as in round 2. Only Origins 3.2 has golden files at the pin (`content/primary/origins-3.2/print/golden/`).

## Control: Origins 3.2 lesson 5

| Check | Result |
|-------|--------|
| Workbooks render at the pin (`answerKey: false`, classic) against `lesson-05-no-key.html` | Byte-equal (836716 characters each) |
| Kit body against the golden body (whitespace normalized, QR reduced to its width) | Equal |
| Kit body against the Workbooks body | Equal (75680 characters) |
| Print CSS blocks: kit against Workbooks, and Workbooks against the golden | Equal |

The golden still matches the Workbooks render at `508a40e1`. The kit equals both. The N11 change (`score_total`, `score_good`, `score_review`) did not alter the classic output.

## Checks per lesson

Each of the 9 renders had the same result.

| Check | Result |
|-------|--------|
| Body, whitespace normalized, QR reduced to its pixel width | Equal |
| Body tag | `<body>` in both. No `look-chibi-quest` class and no `data-look` style block |
| Head style blocks | 2 and 2. Block 1 (font faces, 2037 characters) and block 2 (classic print CSS, 12909 characters) are equal after whitespace normalization and the `src` replacement |
| Font face lines | 17 and 17. The `src` is `/print-fonts/<file>.woff2` in the kit and a data URL in Workbooks (allowed) |
| QR codes | 2 and 2 in each document. The data URLs differ in the mask (allowed) |
| Head script | The kit has the print bridge script. Workbooks has the unpkg Paged.js script (allowed) |

## Allowed differences found

| # | Difference | Class |
|---|------------|-------|
| 1 | QR code data URLs (2 per lesson). The kit uses `qrcode`, Workbooks uses `qrcode-generator`. Reduced to the pixel width, they are equal | Allowed |
| 2 | Font face `src`: kit `/print-fonts/<file>.woff2`, Workbooks data URL | Allowed (by design) |
| 3 | Head script: kit print bridge, Workbooks Paged.js. Outside the body | Allowed (by design) |
| 4 | Document length: kit 220700 to 251247 characters, Workbooks 833349 to 862452 (data URL fonts) | Allowed (same cause as 2) |

There is no other difference.

## Method

1. Scratch copy: `git -C /home/daniebo/Desktop/Workbooks archive 508a40e1… dashboard content/primary/{origins-1,origins-2,origins-3.1,quest-4}/print content/primary/origins-3.2/print/golden content/primary/origins-3.2/print/p05.json | tar -x -C /tmp/opencode/pk-r3-sweep`. `dashboard/node_modules` links to the Workbooks `node_modules` (read only). Workbooks was not written.
2. Workbooks render: `lessonDocument(lesson, lessonNumber, seriesName, seriesLevel, { answerKey: false, look: bookLook(book) })` from `dashboard/lib/print/print-export.ts`. `bookLook(book)` returned `classic` for each book. The lesson and the series fields come from the print data JSON.
3. Kit render: `printLessonSchema.parse` on the same print data JSON, then `renderPrintLesson({ printLesson })` from `packages/domain/src/primary-books/print/render.ts`.
4. Compare: `<body` to `</body>`; whitespace collapsed to one space; each QR data URL reduced to the `width` of its SVG (as in `render.test.ts`). Head: each `<style>` block compared with whitespace collapsed and `src: url(...)` replaced by one token.
5. Control: the Workbooks render of `p05.json` compared byte for byte with the golden; the kit body and the Workbooks body compared with the golden body.

Every node command ran through `heavy-run.sh -c '<command>'` with `HEAVY_MEMORY_MAX=14G`. The compare scripts are the round 2 scripts with the scratch folder renamed.

## Not verified

- No PDF was made in this sweep. The proof is the HTML (body and CSS).
- The monorepo print page itself (`/teacher/.../print`) was not opened in a browser.
- 8 of the 56 lessons of the four books were rendered. The other lessons were not rendered.
- Origins 3.1 has `e12.json` besides `l01` to `l14` (no `l12`). It was not rendered.
- The pictures keep the route stored in the print data. No picture file was loaded or compared.
- Workbooks `node_modules` is the head install, not the pin install.
- The answer key page (`answerKey: true`) was not compared. The sweep used `answerKey: false`.

Note (2026-12-13): this record was made at the kit pin 508a40e1; the kit pin is now f32514b1b99f189c485403440a0f8e8c6d7c3d6e; Review A round 5 re-rendered all 154 chibi lessons (4 items each) and the 3- and 6-item variants: byte-identical to the 508a40e1 port, so this record still holds. Classic output is byte-identical in 210 of 210 documents at HEAD.
