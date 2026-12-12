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

Fix: point the article service link and its product metadata to the localized Managed Service page.

Source: `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/en/ep-programs-is-the-roi-worth-it.md:7,122`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/th/ep-programs-is-the-roi-worth-it.md:7,96`.

## 2. Acceptance criteria

A reviewer checks each line by command or file read.

| # | Criterion |
|---|---|
| A-1 | A new test fails on master. It scans the two EP article markdown files and the Thai segments JSON file for internal links. |
| A-2 | The test asserts each internal link resolves to an existing route. |
| A-3 | The test asserts the EP article link, its `product` metadata, and the Thai segments link resolve to the localized `/services/managed-service` page. |
| A-4 | After the fix, the test command below passes. |
| A-5 | The UX check of section 5 passes at both widths in both languages. |

Test command: `pnpm --filter www-reading-advantage test`.

## 3. Hard limits

- No new public claim.
- No price, date, or number change.
- No new Thai string. Reuse existing locale strings.
- If a new Thai string proves necessary, add one plan line `[b] deferred:thai Task <id> for Daniel`. Stop that scope.
- No deploy. No production access. No network use.
- No code change outside `apps/www-reading-advantage`.
- This card fixes only the two EP article files. A broken link outside them is a plan note for the orchestrator, not a fix in this card.

## 4. Files

| File | Use |
|---|---|
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/en/ep-programs-is-the-roi-worth-it.md:7,122` | English article link and metadata. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/th/ep-programs-is-the-roi-worth-it.md:7,96` | Thai article link and metadata. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/th/ep-programs-is-the-roi-worth-it-segments.json:31` | Thai segments link. The link path changes to `/services/managed-service` only; the copy stays. |

The line ranges match the files at this HEAD. Line 7 holds the `product` metadata. Lines 122 and 96 hold the body link.

## 5. UX check

Check 390 px and 1440 px widths. Check the English and Thai pages. Page: `/{locale}/blog/ep-programs-is-the-roi-worth-it`. Confirm the service link reaches the localized Managed Service page. Confirm no 404 remains on that path.

## 6. Open questions

None.
