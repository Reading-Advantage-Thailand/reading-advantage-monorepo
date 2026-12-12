# Track Specification: Science demo intent

**Track ID:** `www_science_demo_intent_20261212`
**Type:** bug fix under the full Measure gates.
**Source:** PM order 2026-12-12. Finding C-1 [Major] of Review C of the card `www_home_demo_handoff_20261212` (`measure/runs/www_home_demo_handoff_20261212/review-c-ea8ef87.json`).
**Design authority:** `apps/www-reading-advantage/DESIGN.md`.
**Scope:** `apps/www-reading-advantage` only. No change leaves that app.

## 1. Finding

C-1 [Major]. A Science buyer clicks "Request Demo" or "ขอสาธิต" and reaches `/contact?program=science`. The page shows the program name and a general email instruction. All three email drafts omit the demo request and the program. The buyer must supply both again. Evidence: `products/science-advantage/page.tsx:89,400` and `contact/page.tsx:52-64,74-84`.

The contact page (shipped by `www_home_demo_handoff_20261212`, in master) already reads the query. With `request=demo` it shows the purpose line and puts the localized demo label in the email subject. With both values it shows both lines.

Fix: both Science page links that today point to `/contact?program=science` (the hero link, line 89, and the closing link, line 400) point to the string href `/contact?request=demo&program=science`. No change to the contact page. No new string, no locale file change.

Source: `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:89,400`.

## 2. Acceptance criteria

A reviewer checks each line by command or file read.

| # | Criterion |
|---|---|
| A-1 | Both Science links (hero and closing) have the exact string href `/contact?request=demo&program=science`. The English and Thai pages render the same hrefs. |
| A-2 | No other href of the Science page changed. |
| A-3 | The contact page file is unchanged. Proof: `git diff --stat` over the change touches no contact file. |
| A-4 | The Science tests pass (`pnpm --filter www-reading-advantage exec vitest run science-advantage`), the app lint passes, and `tsc --noEmit` passes. |
| A-5 | The UX browser review at 390 px and 1440 px in English and Thai shows the combined arrival after each click: the purpose line, the program line, and the next-step line, visible and in that order. The three email hrefs carry the encoded localized label as subject. Read the hrefs from the DOM. Do not click a mailto link. |

Test command: `pnpm --filter www-reading-advantage exec vitest run science-advantage`.

## 3. Hard limits

- No new string or locale key. No locale file change.
- No contact page change.
- No public claim, price, date, or number change.
- No deploy. No production access. No network use.
- No code change outside `apps/www-reading-advantage`.

## 4. Files

| File | Use |
|---|---|
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:89,400` | The two links that get the new href. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.test.tsx` | The tests that pin the href. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.adversarial.test.tsx` | The adversarial tests that pin the href. |

## 5. UX check

Check 390 px and 1440 px widths. Check the English and Thai pages. Pages: `/{locale}/products/science-advantage` and `/{locale}/contact?request=demo&program=science`. Confirm the combined arrival after each click: the purpose line `pages.home.hero.cta`, then the program line `pages.products.scienceAdvantage.hero.title`, then the next-step line `pages.contact.email.description`, visible and in that order. Read the three email hrefs from the DOM and confirm each carries `?subject=` with the encoded localized label. Do not click a mailto link.

## 6. Lessons carried

- The tests must assert exact values and visibility. Never assert a substring or a count alone. Two earlier cards failed Review A on test strength: a white background passed one test, and one test missed a visibility check.
- Review B is not applicable: the diff holds a constant href and no input flow. Review C applies: the change touches a route and a flow.

## 7. Open questions

None.
