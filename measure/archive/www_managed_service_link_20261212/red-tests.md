# Red tests — Managed Service article link

Track: `www_managed_service_link_20261212`. Phase 1, task 1.1.
Base: `fa82e204ebfb460d09914eb82bbda1233b831ca2`.
Date: 2026-12-12.

Test file: `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/internal-links.test.ts`.
The test reads the three files of spec section 4 and no other file. It changes no content file.

## Test rows

The test file holds 14 tests. One test fails today. 13 tests are controls and pass today.

| ID | Test | Rule | Why it fails today, or why it is a control | Spec criterion |
|---|---|---|---|---|
| R-1 | route set: holds the Managed Service route and not the broken product route | Route set | Control: `/services/managed-service` is a route, `/products/managed-services` is not | A-2 |
| R-2 | route set: drops (group) and [locale] segments and keeps [param] segments | Route set | Control: `/`, `/products/reading-advantage`, `/blog/[slug]`, `/blog/page/[page]` present, no `(` or `[locale]` left | A-2 |
| R-3 | route set: `/blog/some-slug` resolves through `/blog/[slug]` | Edge case 4 | Control: positive control of the dynamic segment | A-2 |
| R-4 | route set: a [param] segment matches exactly one segment | Route set | Control: `/blog/page/2` resolves; `/blog/a/b` and `/services/managed-service/extra` do not | A-2 |
| N-1 | negative control: `/products/nope` is unresolved and gives the line `x.md: /products/nope` | Resolver | Control: proves the resolver and the line builder report a bad link | A-1, A-2 |
| N-2 | negative control: `/en/services/managed-service` and `/th/...` are unresolved | Locale prefix | Control: spec decision, plain paths only; `/services/managed-service` resolves | A-2 |
| N-3 | negative control: plural typo, trailing slash, capital letter, broken path are unresolved | Resolver | Control: the exact forms of mutations m6 and m8 | A-2, A-3 |
| D-1 | read rule: reads exactly the five targets of the review, one per file and kind | Read rule | Control: the list of (file, kind) equals `[en product, en bold, th product, th bold, th segment]`; each path is the broken or the fixed path | A-1 |
| D-2 | read rule: each product value is the value on line 7 | Read rule | Control: line 7 of each Markdown file is `product: "<path>"` and equals the read entry | A-1, A-3 |
| D-3 | read rule: `**` is trimmed from the bold path (en line 122, th line 96) | Edge case 1 | Control: exactly one bold entry per Markdown file, no `*` in it, on the named line | A-1 |
| D-4 | read rule: the path after Thai text in the segments value is found and the Thai text is skipped | Edge case 2 | Control: exactly one segment entry, ASCII only, no space; line 31 holds Thai text | A-1 |
| D-5 | read rule: `coverImage` and `imageDescription` are skipped | Edge case 3 | Control: the real `coverImage` is a path-shaped string and is not read; synthetic files with a path in `imageDescription` or `coverImage` give `[]` | A-1 |
| D-6 | read rule: synthetic file reads each kind, trims, skips external links and images | Read rule | Control: exact list of (kind, path) for a made-up Markdown and JSON | A-1 |
| F-1 | EP article paths: every internal path of the three files resolves to a route | Edge case 5, normal case | Fails: five unresolved lines (below) | A-1, A-2, A-3, A-4 |

F-1 asserts first that the five known (file, kind) targets are present, so a read rule that finds nothing cannot pass it. It then asserts that the list of lines `<file>: <path>` equals `[]`.

## Red command

`pnpm --filter www-reading-advantage exec vitest run internal-links`

Result: exit code 1. Test files 1 failed. Tests 1 failed, 13 passed.
The failure is F-1. Its received list holds five lines:

```
en/ep-programs-is-the-roi-worth-it.md: /products/managed-services   (product, line 7)
en/ep-programs-is-the-roi-worth-it.md: /products/managed-services   (bold, line 122)
th/ep-programs-is-the-roi-worth-it.md: /products/managed-services   (product, line 7)
th/ep-programs-is-the-roi-worth-it.md: /products/managed-services   (bold, line 96)
th/ep-programs-is-the-roi-worth-it-segments.json: /products/managed-services   (segment, line 31)
```

Lint on the test file (`pnpm --filter www-reading-advantage exec eslint` on it): exit 0.
`pnpm --filter www-reading-advantage exec tsc --noEmit`: exit 0.

## Breakage proof (mutations)

Each run: a temporary edit of the content files (or of one `page.tsx` for m27),
then `pnpm --filter www-reading-advantage exec vitest run internal-links`
through heavy-run, then `git checkout --` of the edited files. m10 to m26 start
from the Green state (every path fixed, as in m9) and add the named change.
Exit code 1 means the test failed. No content file holds a mutation at commit.

Test names are shortened: **F-1** is the final test; **D-1** to **D-4** and **R-1**, **N-2** are the rows above.

| ID | Mutation | Exit | Failing tests | Final unresolved lines |
|---|---|---|---|---|
| m1 | fix only the English `product` value | 1 | F-1 | en: old path (bold), th md x2, th json |
| m2 | fix only the Thai `product` value | 1 | F-1 | en x2, th md (bold), th json |
| m3 | fix only the English bold body path | 1 | F-1 | en (product), th md x2, th json |
| m4 | fix only the Thai bold body path | 1 | F-1 | en x2, th md (product), th json |
| m5 | fix only the Thai segments token | 1 | F-1 | en x2, th md x2 |
| m6 | fix all five with `/services/managed-services` | 1 | D-1, F-1 | five lines `<file>: /services/managed-services` |
| m7 | fix all five with `/en/services/managed-service` | 1 | D-1, F-1 | five lines `<file>: /en/services/managed-service` |
| m8 | fix all five with `/services/managed-service/` | 1 | D-1, F-1 | five lines `<file>: /services/managed-service/` |
| m9 | fix all five correctly (Green state) | 0 | none (14 passed) | none |
| m10 | Green plus a second wrong bold path `/products/nope` in the English body | 1 | D-1, D-3, F-1 | `en/ep-programs-is-the-roi-worth-it.md: /products/nope` |
| m11 | Green plus other Thai words before the path in the segments file | 0 | none (14 passed) | none |
| m12 | Green plus `coverImage` of both Markdown files set to `/blog/missing.jpg` | 0 | none (14 passed) | none |

Mutations of my own, not in the plan:

| ID | Mutation | Exit | Failing tests | Final unresolved lines |
|---|---|---|---|---|
| m10b | Green plus a Markdown link `[x](/products/nope)` in the Thai article | 1 | D-1, F-1 | `th/ep-programs-is-the-roi-worth-it.md: /products/nope` |
| m10c | Green plus a second token `/products/nope` in the Thai segments `text` | 1 | D-1, D-4, F-1 | `th/...-segments.json: /products/nope` |
| m13 | Green plus a path in an `imageDescription` | 0 | none (skipped) | none |
| m15 | Green plus an external link `https://example.com/products/nope` | 0 | none (skipped) | none |
| m16 | Green plus a link `/en/services/managed-service` in the English body | 1 | D-1, F-1 | `en/ep-programs-is-the-roi-worth-it.md: /en/services/managed-service` |
| m17 | Green with no space between the Thai text and the segments path | 1 | D-1, D-4, F-1 | none: the read rule misses the token; the guard of F-1 fails |
| m19 | Green with `product: "/services/managed-service#top"` (English) | 1 | D-1, F-1 | `en/...: /services/managed-service#top` |
| m20 | Green with the English `product` line removed | 1 | D-1, D-2, D-3, F-1 | none: the five targets are not all present |
| m21 | Green with the English bold path in capitals | 1 | D-1, F-1 | `en/...: /Services/Managed-Service` |
| m22 | Green with the English bold path turned into a Markdown link | 1 | D-1, D-3, F-1 | none: the entry kind changes |
| m23 | Green with a comma inside the bold span (`**/services/managed-service,**`) | 0 | none (trim of `,` holds) | none |
| m24 | Green with the Thai bold span turned into plain text | 1 | D-1, D-3, F-1 | none: the bold target is not read |
| m25 | Green with a full stop after the path in the segments value | 0 | none (trim of `.` holds) | none |
| m26 | Green plus a segments value that starts with `/products/nope` | 1 | D-1, D-4, F-1 | `th/...-segments.json: /products/nope` |
| m27 | Green with `services/managed-service/page.tsx` renamed (route removed) | 1 | R-1, N-2, F-1 | five lines `<file>: /services/managed-service` |

m1 to m4 leave duplicate lines in the real output (two lines for one file when
both its targets stay broken). The table lists the files that stay broken.

No required mutation survives. A mutation that passes (m9, m11, m12, m13, m15,
m23, m25) is a case where the test must pass.

## Notes for Green

- Change only the path text `/products/managed-services` to `/services/managed-service` at these five places:
  - `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/en/ep-programs-is-the-roi-worth-it.md:7` (`product`)
  - `.../en/ep-programs-is-the-roi-worth-it.md:122` (bold body path)
  - `.../th/ep-programs-is-the-roi-worth-it.md:7` (`product`)
  - `.../th/ep-programs-is-the-roi-worth-it.md:96` (bold body path)
  - `.../th/ep-programs-is-the-roi-worth-it-segments.json:31` (token after Thai text)
- After that change, the whole file passes (mutation m9).
- Add no Markdown link, no second bold path, and no locale prefix (m10, m16, m22).
