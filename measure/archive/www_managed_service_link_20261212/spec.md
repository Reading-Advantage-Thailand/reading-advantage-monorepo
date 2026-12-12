# Track Specification: Managed Service article link

**Track ID:** `www_managed_service_link_20261212`
**Type:** bug fix under the full Measure gates.
**Source:** PM order 2026-12-12. Finding G-3 (F-03) of `measure/archive/www_ux_review_20261212/findings.md` (commits 606ceda49 and df08f3819).
**Design authority:** `apps/www-reading-advantage/DESIGN.md`.
**Scope:** `apps/www-reading-advantage` only. No change leaves that app.

## 1. Finding

F-03. Page `/{locale}/blog/ep-programs-is-the-roi-worth-it`. Widths 390 px and 1440 px. Languages English and Thai. Impact high.

Screenshots: `measure/archive/www_ux_review_20261212/screenshots/service-article.webp`, `measure/archive/www_ux_review_20261212/screenshots/service-404.webp`.

What is wrong: the article directs interested schools to `/products/managed-services`. That path returned HTTP 404 in both languages; `/services/managed-service` returned HTTP 200.

Fix: point the article service link and its product metadata to the localized Managed Service page. The body path is bold text. Green changes only its path text and adds no Markdown link. The clickable service link is the `ProductCTA` link that the `product` value builds.

Source: `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/en/ep-programs-is-the-roi-worth-it.md:7,122`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/th/ep-programs-is-the-roi-worth-it.md:7,96`.

## 2. Acceptance criteria

A reviewer checks each line by command or file read.

| # | Criterion |
|---|---|
| A-1 | A new test fails on master. It scans the two EP article markdown files and the Thai segments JSON file for internal paths. |
| A-2 | The test asserts each internal path resolves to an existing route. The route set comes from the `page.tsx` files under `apps/www-reading-advantage/src/app/[locale]/(marketing)`. The test drops each `(group)` segment, drops the `[locale]` segment, and lets each `[param]` segment match one path segment. The test checks plain paths without a locale prefix, as `ProductCTA` (the `Link` of `@/locales/navigation`) and the sibling post `en/the-paperwork-trap.md:68` do. |
| A-3 | The test asserts the EP article path, its `product` metadata, and the Thai segments path resolve to the localized `/services/managed-service` page. |
| A-4 | After the fix, the test command below passes. |
| A-5 | The UX check of section 5 passes at both widths in both languages. |
| A-6 | `git diff --word-diff -U0 --word-diff-regex='[A-Za-z0-9/_-]+' <base>..HEAD -- <the three files>` shows only that path text changed. |

Test command: `pnpm --filter www-reading-advantage exec vitest run internal-links`. The whole-suite command `pnpm --filter www-reading-advantage test` is information only. The failure of `primary-page-images.test.ts` is outside this card.

The test reads four kinds of targets. In each Markdown file it reads the `product` value, each Markdown link target, and each bold span that starts with `/`. In the segments file it reads each token that starts with `/` in each `text` value. It skips `coverImage` and `imageDescription`. An internal path matches `^/[a-z0-9-]+(/[a-z0-9-]+)*$` after the test trims `*`, `(`, `)`, `.`, and `,`.

## 3. Hard limits

- No new public claim.
- No price, date, or number change.
- No new Thai string. Reuse existing locale strings.
- If a new Thai string proves necessary, add one plan line `[b] deferred:thai Task <id> for Daniel`. Stop work on that string.
- No deploy. No production access. No network use.
- No code change outside `apps/www-reading-advantage`.
- In each of the three files, change only the text `/products/managed-services` to `/services/managed-service`. Keep every other character, including each Thai word, the title, and the tags.
- This card does not regenerate or edit `public/videos/day44-ep-programs-is-the-roi-worth-it-th.mp4`. A new render is paid generation and needs Daniel. The closeout lists the video as unchanged.
- This card fixes only the three files of section 4. A broken link outside them is a plan note for the orchestrator.

## 4. Files

| File | Use |
|---|---|
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/en/ep-programs-is-the-roi-worth-it.md:7,122` | English article path and metadata. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/th/ep-programs-is-the-roi-worth-it.md:7,96` | Thai article path and metadata. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/th/ep-programs-is-the-roi-worth-it-segments.json:31` | Thai segments path. The path changes to `/services/managed-service` only; the copy stays. |

The line ranges match the files at this HEAD. Line 7 holds the `product` metadata. Lines 122 and 96 hold the body path.

## 5. UX check

Check 390 px and 1440 px widths. Check the English and Thai pages. Page: `/{locale}/blog/ep-programs-is-the-roi-worth-it`. Confirm the `ProductCTA` link reaches `/{locale}/services/managed-service` with HTTP 200. Confirm the bold path text shows `/services/managed-service`. Confirm no 404 remains on that path. The CTA name changes to Managed Service. This change is expected and is not a copy rewrite.

## 6. Open questions

None.
