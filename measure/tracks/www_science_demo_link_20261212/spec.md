# Track Specification: Science demo action route

**Track ID:** `www_science_demo_link_20261212`
**Type:** bug fix under the full Measure gates.
**Source:** PM order 2026-12-12. Finding G-1 (F-01) of `measure/tracks/www_ux_review_20261212/findings.md` (commits 606ceda49 and df08f3819).
**Design authority:** `apps/www-reading-advantage/DESIGN.md`.
**Scope:** `apps/www-reading-advantage` only. No change leaves that app.

## 1. Finding

F-01. Page `/{locale}/products/science-advantage`. Widths 390 px and 1440 px. Languages English and Thai. Impact high.

Screenshots: `measure/tracks/www_ux_review_20261212/screenshots/science-demo.webp`, `measure/tracks/www_ux_review_20261212/screenshots/science-form.webp`.

What is wrong: "Request Demo" points to `#waitlist`, but the page source has no matching target. The visible email form has no submission handler, destination, or named email field.

Fix: route the demo action to the existing contact channel with the Science program selected. Remove the inactive form from the inquiry path.

Source: `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:89,399–410`.

## 2. Acceptance criteria

A reviewer checks each line by command or file read.

| # | Criterion |
|---|---|
| A-1 | A new test fails on master. It asserts the Science demo action target exists. |
| A-2 | The test asserts the target is the contact route with Science selected. |
| A-3 | The test asserts no handler-less form remains in the inquiry path. |
| A-4 | After the fix, the test command below passes. |
| A-5 | The UX check of section 5 passes at both widths in both languages. |

Test command: `pnpm --filter www-reading-advantage test`.

## 3. Hard limits

- No new public claim.
- No price, date, or number change.
- No new Thai string. Reuse existing locale strings.
- If a new Thai string proves necessary, add one plan line `[b] deferred:thai Task <id> for Daniel` and stop that scope.
- No deploy. No production access. No network use.
- No code change outside `apps/www-reading-advantage`.

## 4. Files

| File | Use |
|---|---|
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:89,399–410` | Demo action and the inactive form. |

## 5. UX check

Check 390 px and 1440 px widths. Check the English and Thai pages. Pages: `/{locale}/products/science-advantage` and the contact arrival page. Confirm the demo action reaches contact with Science selected. Confirm no inactive form remains in the path.

## 6. Open questions

None. The orchestrator decides the rest.
