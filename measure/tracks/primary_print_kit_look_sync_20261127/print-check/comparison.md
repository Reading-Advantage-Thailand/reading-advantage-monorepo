# Print check: Quest 6.2 lesson 5 (task 2.1)

Track: `primary_print_kit_look_sync_20261127`. Date: 2026-12-13. Monorepo HEAD at the start: `bbb651096`.

## Result

The monorepo print kit prints Quest 6.2 lesson 5, "Ben, Meet Me at Ten", like Workbooks at the pin.
The two bodies are equal. The look CSS is equal. The two PDF files have the same text on every page.

| Check | Result |
|-------|--------|
| Body, whitespace normalized, QR reduced to its pixel width | Equal (77217 characters each) |
| Not allowed differences | None |
| Look CSS of `<style data-look="chibi-quest">`, without the font face lines | Equal. The CSS holds no theme token, so no substitution was needed |
| Font face lines of that style block | 9 and 9. Equal except the `src`: kit `/print-fonts/<file>`, Workbooks data URL (allowed) |
| Classic print CSS block (the second `<style>`) | Equal after whitespace normalization. It includes the chibi theme colors |
| Body tag | `<body class="look-chibi-quest">` in both |
| `.chibi-step3-keep` containers | 1 in the kit, 1 in Workbooks |
| Div balance of step 3 (`section.read-article-step`) | Kit: 30 opens, 30 closes, lowest depth 0, final depth 0. Workbooks: the same |
| Div balance of the whole body | Kit 319 and 319. Workbooks 319 and 319 |
| Sections in the document | 15 in both |
| PDF, plain Chrome print, A4 | 15 pages each. Text of all 15 pages equal (`pdftotext -layout`). Page 1 equal |
| PDF, Paged.js (the method of the earlier card), A4 | 14 pages each. Text equal |
| Page images at 50 dpi (`pdftoppm`) | 13 of 15 pages are byte-equal. Pages 4 and 12 differ only in a 36 by 36 pixel box: the QR code |

## Lesson and data

- Lesson: Quest 6.2, lesson 5, "Ben, Meet Me at Ten" (`q6-2/5`). It has the step 3 keep container. The Quest 6.2 book has 14 lessons.
- Source (read only, at the pin `d9a83b24e981c754364b7fe919456b1e0abad243`): `primary/quest-6.2-a1/05-Ben, Meet Me at Ten _workbook.json` (the project lesson, as `bookLessons` reads it) and `primary/quest-6.2-a1/project.json` (series "Quest", level "6.2", CEFR "A1+", look `chibi-quest`).
- Print data: `quest-6.2-5-print-data.json` (14856 bytes). Fields: `seriesName` "Quest 6.2", `seriesLevel` "A1+", `lessonNumber` 5, `packageKey` `q6-2/5`, `lesson`, `workbooksCommit` (the pin). It passes `printLessonSchema`. It has no `look`: `printLookOf` gives `chibi-quest` from the series name.
- The pictures keep the local route `/api/files?root=content&path=quest-6.2/media/l05/<file>`. The package `l05.json` holds `db.new.articleId` and no `db.legacy.articleId`, so `bucketPictures` at the pin refuses the lesson. No bucket object is known for the pictures. The kit and Workbooks render the same URLs. This does not change the comparison.

## Method

1. Copy Workbooks at the pin: `git archive d9a83b24… dashboard primary/quest-6.2-a1 content/primary/quest-6.2/l05.json | tar -x -C /tmp/opencode/pk-wb`. Link `dashboard/node_modules` to the Workbooks `node_modules` (read only). Workbooks was not written. Its `node_modules` match the Workbooks head lockfile, not the pin lockfile (Handlebars 4.7.10).
2. Workbooks render: a script in the scratch copy calls `renderMultipleLessons([lesson], { type: 'primary', seriesName: 'Quest 6.2', seriesLevel: 'A1+', firstLessonNumber: 5, look: 'chibi-quest' })` and `wrapSingleLessonDocument(html, null, { …, look: 'chibi-quest' })`. The answer key is `null`.
3. Kit render: a script outside the repository calls `printLessonSchema.parse` on the print data and `renderPrintLesson({ printLesson })` from `packages/domain/src/primary-books/print/render.ts`.
4. Compare: `<body>` to `</body>`; whitespace collapsed to one space; each QR data URL reduced to the `width` of its SVG, as in `render.test.ts`. The `&#x3D;` form of `=` is the same in both (same Handlebars escaping).
5. PDF: system Chrome through Playwright from the Workbooks `node_modules`. The kit file uses a temporary copy in which `/print-fonts/` points at `apps/primary-advantage/public/print-fonts/` and the `/api/files` pictures point at `file://…/Workbooks/content/primary/`. The Workbooks copy has the unpkg Paged.js script removed and the same picture rewrite. Both use `emulateMedia print`, `preferCSSPageSize`, and `printBackground`. The plain print is the way the app prints. The Paged.js print is the way Workbooks `make-lesson-pdfs.ts` prints.

Every command ran through `heavy-run.sh -c '<command>'` with `HEAVY_MEMORY_MAX=14G`.

```
cd /tmp/opencode/pk-wb/dashboard && ./node_modules/.bin/tsx _pk.ts          # print data and Workbooks render
cd packages/domain && pnpm exec tsx /tmp/opencode/pk-kit.ts                 # kit render
node /tmp/opencode/pk-cmp.mjs ; node /tmp/opencode/pk-cmp2.mjs              # body, CSS, div checks
node /tmp/opencode/pk-pdf.mjs                                               # PDF files
pdftotext -layout, pdfinfo, pdffonts, pdftoppm -r 50                        # PDF checks
```

## Differences

| # | Difference | Class |
|---|------------|-------|
| 1 | QR code data URL (two codes). The kit uses `qrcode`, Workbooks uses `qrcode-generator`. They pick another mask. Reduced to the pixel width, the codes are equal | Allowed |
| 2 | Font face `src` in the chibi style block and in the classic style block: kit `/print-fonts/<file>.woff2`, Workbooks data URL | Allowed (by design) |
| 3 | The kit head has no Paged.js script and it carries the print bridge. Workbooks has the Paged.js script | Allowed (by design, outside the body) |
| 4 | Document length: the kit is 245792 bytes with URL fonts. The Workbooks document is 1043145 bytes with data URL fonts | Allowed (same cause as 2) |

There is no difference of a not-allowed class.

## Files

- `quest-6.2-5-print-data.json`: the print data.
- `quest-6.2-5-kit.html`: the full kit document (245792 bytes).
- `quest-6.2-5-workbooks-body.html`: the Workbooks document from `<body` to the end (207817 bytes). The Workbooks head holds data URL fonts (about 1 MB) and is not saved.
- `quest-6.2-5-kit.pdf` and `quest-6.2-5-workbooks.pdf`: the plain Chrome print, 15 pages each, 1745078 and 1745091 bytes. The Paged.js PDF files were not kept (14 pages each, 1731442 and 1731457 bytes, text equal).

## Not verified

- The monorepo print page itself (`/teacher/.../print`) was not opened in a browser. The proof is the `renderPrintLesson` output.
- The pictures render from local files in the PDF. The bucket pictures of Quest 6.2 do not exist yet (see above).
- One lesson only. The other 13 lessons of Quest 6.2 were not rendered.
- Workbooks `node_modules` is the head install, not the pin install.
- The Workbooks working tree has changes of other work (`measure/runs/primary_v2_look_20261020/*`, `video/…`, untracked files). The scratch copy came from `git archive`, so those changes did not enter the render.
