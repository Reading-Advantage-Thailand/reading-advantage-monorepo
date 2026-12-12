# Track Specification: Home demo handoff

**Track ID:** `www_home_demo_handoff_20261212`
**Type:** bug fix under the full Measure gates.
**Source:** PM order 2026-12-12. Finding G-2 (F-02) of `measure/archive/www_ux_review_20261212/findings.md` (commits 606ceda49 and df08f3819).
**Design authority:** `apps/www-reading-advantage/DESIGN.md`.
**Scope:** `apps/www-reading-advantage` only. No change leaves that app.

## 1. Finding

F-02. Page `/{locale}` leading to `/{locale}/contact`. Widths 390 px and 1440 px. Languages English and Thai. Impact high.

Screenshots: `measure/archive/www_ux_review_20261212/screenshots/home-demo.webp`, `measure/archive/www_ux_review_20261212/screenshots/contact-entry.webp`.

What is wrong: "Book a 20-min demo" opens a generic contact page. Its main action opens a support email without a subject or any sign of a demo request.

Fix: set the home demo link href to the string `/contact?request=demo`. The contact page (`contact/page.tsx` lines 57–61 and its caller) reads `request` and `program` from the query and shows the next step on arrival. `program=science` from G-1 is read and shown as the program name only if an existing locale string names the program. Otherwise the page shows the request purpose only. The mailto action carries a subject. The subject is the existing, already localized label of the home demo button, the key `pages.home.hero.cta` in `apps/www-reading-advantage/src/locales/pages/home.ts`. The en file holds "Book a 20-min demo" (line 66) and the th file holds "จองสาธิต 20 นาที" (line 292). No new Thai string is needed, and no Task for Daniel is needed.

Source: `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.tsx:135,428`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.tsx:57–61`.

## 2. Acceptance criteria

A reviewer checks each line by command or file read.

| # | Criterion |
|---|---|
| A-1 | A new test fails on master because the home demo link href is `/contact` without `request=demo`. |
| A-2 | The test asserts the contact email action carries a subject. |
| A-3 | The test asserts the contact page reads `request` from the query and shows the next step on arrival. |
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

## 4. Files

| File | Use |
|---|---|
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.tsx:135,428` | Home demo action. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.tsx:57–61` | Contact page query read, next step, and email action. |

This card owns `contact/page.tsx`. The Science card (G-1) does not edit it.

## 5. UX check

Check 390 px and 1440 px widths. Check the English and Thai pages. Pages: `/{locale}` and `/{locale}/contact`. Confirm arrival shows the request purpose and the next step. Confirm the email action carries a subject.

## 6. Open questions

None.
