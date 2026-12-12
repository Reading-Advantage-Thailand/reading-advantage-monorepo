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

Fix: both demo links, `hero.cta` (page.tsx:135) and `impact.cta` (page.tsx:428), get the string href `/contact?request=demo`.

Arrival rules:

- (a) `request` is known only when it is the string `demo`. `program` is known only when it is the string `science`. Any other value counts as absent: another letter case, an empty value, a repeated key (an array), or other text. A query value is never rendered as text and never put in the subject. Only the locale strings below are rendered.
- (b) With at least one known value, the hero description shows these elements in this order, in place of `pages.contact.subtitle`:
  - For `request=demo`, the purpose line is `pages.home.hero.cta`. Read it with `getScopedI18n('pages.home')`, key `hero.cta`.
  - For `program=science`, the program line is `pages.products.scienceAdvantage.hero.title`. It reads "Science Advantage" in en, th, and zh. Read it with `getScopedI18n('pages.products.scienceAdvantage')`, key `hero.title`.
  - Then the next-step line is `pages.contact.email.description`.
- (c) With no known value the page renders as today.

The Science card `www_science_demo_link_20261212` sends only `program=science`. Rule (b) defines the arrival for that value.

Query read: the contact page reads the query through the optional prop `searchParams?: Promise<{ [key: string]: string | string[] | undefined }>` and awaits it. It does not use `useSearchParams`. `ContactPage()` with no argument renders the generic view.

Email action: the page builds one `mailtoHref`. The three mailto links use it. With `request=demo` it is `mailto:${contactDetails.supportEmail}?subject=${encodeURIComponent(label)}`, where `label` is `pages.home.hero.cta`. In every other case it is `mailto:${contactDetails.supportEmail}` with no subject, so the generic view does not change.

The subject label is the existing, already localized label of the home demo button, the key `pages.home.hero.cta` in `apps/www-reading-advantage/src/locales/pages/home.ts`. The en file holds "Book a 20-min demo" (line 66) and the th file holds "จองสาธิต 20 นาที" (line 292). No new Thai string is needed, and no Task for Daniel is needed.

Source: `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.tsx:135,428`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.tsx:59,90,211`.

## 2. Acceptance criteria

A reviewer checks each line by command or file read.

| # | Criterion |
|---|---|
| A-1 | A new test fails on master because the href of the home demo link is `/contact` without `request=demo`. |
| A-2 | With `request=demo` each mailto link href ends in `?subject=` and the encoded label. In the generic view each mailto href is exactly `mailto:support@reading-advantage.com`. |
| A-3 | The test asserts the contact page reads `request` from the query, and `pages.contact.email.description` shows in two elements (the hero line and the email card) on arrival. |
| A-4 | After the fix, the files of the test command, the app lint, and `tsc --noEmit` pass. The failure of `primary-page-images.test.ts` in the whole suite predates this card and is out of scope. |
| A-5 | The UX check of section 5 passes at both widths in both languages. |
| A-6 | Neither value: no text `pages.home.hero.cta`, one text `pages.contact.email.description`, and each of the three mailto links has the href exactly `mailto:support@reading-advantage.com`. |
| A-7 | `request=demo`: the purpose line `pages.home.hero.cta` shows, and `pages.contact.email.description` shows in two elements (the hero line and the email card). |
| A-8 | `program=science` alone: the program line `pages.products.scienceAdvantage.hero.title` shows, the purpose line does not, and the mailto href has no subject. |
| A-9 | Both values: the purpose line and the program line show. |
| A-10 | Unknown values `request=DEMO`, `request=` (empty), `program=math`, and `request=<script>` give the generic view. The page text holds none of the raw values. |
| A-11 | Repeated key `request=demo&request=x` (an array) gives the generic view. |

Test command: `pnpm --filter www-reading-advantage exec vitest run '(home)/page.test' 'contact/page.test' phase-4 no-gse-in-customer-copy`.

## 3. Hard limits

- No new public claim.
- No price, date, or number change.
- No new Thai string. Reuse existing locale strings.
- If a new Thai string proves necessary, add one plan line `[b] deferred:thai Task <id> for Daniel`. Stop work on that string.
- No deploy. No production access. No network use.
- No code change outside `apps/www-reading-advantage`.
- The contact page renders no query value. Only the locale strings of section 1 are rendered.

## 4. Files

| File | Use |
|---|---|
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.tsx:135,428` | Home demo action. |
| `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.tsx:57-61,90,211` | The contact page reads the query, shows the next step, and builds the email action. |

This card owns `contact/page.tsx`. The Science card `www_science_demo_link_20261212` does not edit it.

## 5. UX check

Check 390 px and 1440 px widths. Check the English and Thai pages. Pages: `/{locale}` and `/{locale}/contact`. Confirm arrival shows the purpose line and the next-step line. Confirm the email action carries a subject. Confirm no raw query value appears as page text.

## 6. Open questions

None.
