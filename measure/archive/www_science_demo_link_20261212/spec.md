# Track Specification: Science demo action route

**Track ID:** `www_science_demo_link_20261212`
**Type:** bug fix under the full Measure gates.
**Source:** PM order 2026-12-12. Finding G-1 (F-01) of `measure/archive/www_ux_review_20261212/findings.md` (commits 606ceda49 and df08f3819).
**Design authority:** `apps/www-reading-advantage/DESIGN.md`.
**Scope:** `apps/www-reading-advantage` only. No change leaves that app.

## 1. Finding

F-01. Page `/{locale}/products/science-advantage`. Widths 390 px and 1440 px. Languages English and Thai. Impact high.

Screenshots: `measure/archive/www_ux_review_20261212/screenshots/science-demo.webp`, `measure/archive/www_ux_review_20261212/screenshots/science-form.webp`.

What is wrong: "Request Demo" points to `#waitlist`, but the page source has no matching target. The visible email form has no submission handler, destination, or named email field.

Fix: set the demo link href to the string `/contact?program=science` on the existing `Link` from `@/locales/navigation`. Replace the `<form>` (page.tsx:399–411) with one `Link` to the hero target. Its label is `cta.buttons.requestDemo`. The section heading and text are `cta.heading` and `cta.description`. Keep every `waitlist.*` key, because `www-batch-20261116.locale.test.ts` and `www-batch-20261119.locale.test.ts` read `waitlist.description`. This card does not edit the contact page. G-2 reads `program`. G-2 shows it when an existing locale string names the program.

Source: `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:89,399–411`.

## 2. Acceptance criteria

A reviewer checks each line by command or file read.

| # | Criterion |
|---|---|
| A-1 | A new test fails on master because the demo link href is `#waitlist` and no element has that id. |
| A-2 | The test asserts the demo link href is the string `/contact?program=science`. |
| A-3 | The rendered Science page holds no `form` element and no email `input`. |
| A-4 | After the fix, the Science test files, the app lint, and tsc --noEmit pass. The failure of primary-page-images.test.ts in the whole suite predates this card and is out of scope. |
| A-5 | The UX check of section 5 passes at both widths in both languages. |
| A-6 | The closing link text reaches 4.5:1 contrast on its background at 390 px and 1440 px (finding C-1). |

Test command: `pnpm --filter www-reading-advantage exec vitest run science-advantage` (the whole-suite command `pnpm --filter www-reading-advantage test` stays as a note).

## 3. Hard limits

- No new public claim.
- No price, date, or number change.
- No new Thai string. Reuse existing locale strings.
- If a new Thai string proves necessary, add one plan line `[b] deferred:thai Task <id> for Daniel`. Stop that scope.
- No deploy. No production access. No network use.
- No code change outside `apps/www-reading-advantage`.

## 4. Files

| File | Use |
|---|---|
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:89,399–411` | Demo action and the inactive form. |

This card does not edit the contact page. G-2 reads `program`. G-2 shows it when an existing locale string names the program. The contact page may show the generic view for `program=science` until the card `www_home_demo_handoff_20261212` ships; no gate of this card depends on it.

## 5. UX check

Check 390 px and 1440 px widths. Check the English and Thai pages. Pages: `/{locale}/products/science-advantage` and the contact arrival page. Confirm the opened URL carries `program=science` and the contact page returns HTTP 200. Confirm no inactive form remains on the Science page.

## 6. Open questions

None.
