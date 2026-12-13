# Print check: classic books sweep (task 2.2)

Track: `primary_print_kit_look_sync_20261127`. Date: 2026-12-13. Monorepo HEAD at the start: `45261508e`. Workbooks pin: `d9a83b24e981c754364b7fe919456b1e0abad243`.

## Result

The monorepo print kit prints the 8 lessons like Workbooks at the pin. The 8 bodies are equal. The classic print CSS is equal. No difference of a not-allowed class.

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

Lesson choice: the first lesson of each book and the lesson with the largest print data JSON. The control row is the lesson that already had proof. It checks the scripts.

Origins 1, Origins 2, Origins 3.1 and Quest 4 have no golden file at the pin. Only `content/primary/origins-3.2/print/golden/` holds golden files (`lesson-05.html`, `lesson-05-no-key.html`).

## Golden of Origins 3.2 lesson 5 (control)

| Check | Result |
|-------|--------|
| Workbooks render at the pin (`answerKey: false`, classic) vs `lesson-05-no-key.html` | Equal (836716 characters, 838242 bytes, each) |
| Kit body vs golden body, whitespace normalized, QR reduced to its width | Equal |
| Print CSS blocks of the kit, Workbooks and golden | Equal |

The golden does not predate a template change. The Workbooks render at the pin equals the golden and equals the kit.

## Checks per lesson

Each lesson had the same result.

| Check | Result |
|-------|--------|
| Body, whitespace normalized, QR reduced to its pixel width | Equal |
| Body tag | `<body>` in both. No `look-chibi-quest` class and no `data-look` style block |
| Head style blocks | 2 and 2. Block 1 (font faces, 2037 characters) and block 2 (classic print CSS, 12909 characters) are equal after whitespace normalization and the `src` replacement |
| Font face lines | 17 and 17. The `src` is `/print-fonts/<file>.woff2` in the kit and a data URL in Workbooks (allowed) |
| QR codes | 2 and 2 in each document. The data URLs differ in the mask (allowed) |
| Head script | The kit has the print bridge script. Workbooks has the unpkg Paged.js script (allowed) |

## Method

1. Scratch copy: `git -C Workbooks archive d9a83b24… dashboard content/primary/{origins-1,origins-2,origins-3.1,quest-4}/print content/primary/origins-3.2/print/golden content/primary/origins-3.2/print/p05.json | tar -x -C /tmp/opencode/pk-wb2`. `dashboard/node_modules` links to the Workbooks `node_modules` (read only). Workbooks was not written. Its `node_modules` match the Workbooks head lockfile, not the pin lockfile.
2. Workbooks render: `lessonDocument(lesson, lessonNumber, seriesName, seriesLevel, { answerKey: false, look: bookLook(book) })` from `dashboard/lib/print/print-export.ts`. It calls `renderMultipleLessons([lesson], { type: 'primary', seriesName, seriesLevel, firstLessonNumber, look })` and `wrapSingleLessonDocument(html, null, { …, look })`. `bookLook(book)` returned `classic` for each book. The lesson and the series fields come from the print data JSON (`<book>/print/<file>.json`).
3. Kit render: `printLessonSchema.parse` on the same print data JSON, then `renderPrintLesson({ printLesson })` from `packages/domain/src/primary-books/print/render.ts`. `printLookOf` gave `classic` for each series name. The kit read the print data from the scratch copy (the same bytes as the pin).
4. Compare: `<body` to `</body>`; whitespace collapsed to one space; each QR data URL reduced to the `width` of its SVG (as in `render.test.ts`); the `&#x3D;` form of `=` is the same in both. Head: each `<style>` block compared with whitespace collapsed and `src: url(...)` replaced by one token.
5. Golden: the Workbooks render of Origins 3.2 `p05.json` compared byte for byte, then the kit body and the Workbooks body against the golden body.

Every node command ran through `heavy-run.sh -c '<command>'` with `HEAVY_MEMORY_MAX=14G`.

```
cd /tmp/opencode/pk-wb2/dashboard && ./node_modules/.bin/tsx _sweep.ts      # Workbooks renders (9 files)
cd packages/domain && pnpm exec tsx /tmp/opencode/pk-kit2.ts                 # kit renders (9 files)
node /tmp/opencode/pk-cmp2b.mjs                                              # body and CSS compare
node /tmp/opencode/pk-gold.mjs                                               # golden compare
```

## Differences

| # | Difference | Class |
|---|------------|-------|
| 1 | QR code data URLs (2 per lesson). The kit uses `qrcode`, Workbooks uses `qrcode-generator`. The masks differ. Reduced to the pixel width, they are equal | Allowed |
| 2 | Font face `src`: kit `/print-fonts/<file>.woff2`, Workbooks data URL | Allowed (by design) |
| 3 | The kit head has the print bridge script. Workbooks has the Paged.js script | Allowed (by design, outside the body) |
| 4 | Document length: the kit is about 221 to 251 KB. Workbooks is about 833 to 862 KB (data URL fonts) | Allowed (same cause as 2) |

There is no difference of a not-allowed class.

## Not verified

- No PDF was made in this sweep. The proof is the HTML (body and CSS). The PDF comparison was done for Quest 6.2 lesson 5 only (`comparison.md`).
- The monorepo print page itself (`/teacher/.../print`) was not opened in a browser.
- 8 of the 56 lessons of the four books were rendered. The other lessons were not rendered.
- Origins 3.1 has `e12.json` besides `l01` to `l14` (no `l12`). It was not rendered.
- The pictures keep the route stored in the print data. No picture file was loaded or compared.
- Workbooks `node_modules` is the head install, not the pin install.
- The Workbooks working tree has changes of other work. The scratch copy came from `git archive`, so those changes did not enter the render.
