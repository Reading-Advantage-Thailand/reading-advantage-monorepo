# Plan — Home demo handoff

Track: `www_home_demo_handoff_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-2 (F-02) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. Reviews A and C run as roles of the Measure orchestrator. The adversarial pass runs as a role of the Measure orchestrator. The UX browser review runs at 390 px and 1440 px in English and Thai. The phase acceptance and the final acceptance run as roles of the Measure orchestrator. They are recorded in `measure/runs/www_home_demo_handoff_20261212/`. Review B applies: the contact page reads a query value, and it renders no query value. No new Thai string. No deploy.
Test command: `pnpm --filter www-reading-advantage exec vitest run '(home)/page.test' 'contact/page.test' phase-4 no-gse-in-customer-copy`.

## Phase 1: Keep the home demo purpose at contact

- [x] 1.1 Red: extend `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.test.tsx`. Edit the existing impact CTA test (page.test.tsx:71-81) to expect `/contact?request=demo`. Add the same assertion for the link named `pages.home.hero.cta`. Edge case: the two links to `/mastery-advantage` (`hero.secondaryCta` and `impact.secondaryCta`) keep their href. Create `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.test.tsx`. Call `ContactPage({ searchParams: Promise.resolve({ request: 'demo', program: 'science' }) })`, as the home test passes `params`. Cover these cases: `6c5ba4f`
  Red command `pnpm --filter www-reading-advantage exec vitest run '(home)/page.test' 'contact/page.test' phase-4 no-gse-in-customer-copy`: exit 1, 6 failed (the two home link hrefs; request=demo; program=science alone; both values; the encoded subject), 34 passed (labelled controls: mastery links, generic view, unknown values, repeated key).
  Log: `measure/runs/www_home_demo_handoff_20261212/mid-red-9ea63b4.log`. Tests: `red-tests.md`.
  1. Neither value: no element with the text `pages.home.hero.cta`, and one element with the text `pages.contact.email.description`. Each of the three mailto anchors has the href exactly `mailto:support@reading-advantage.com`. This is the generic view.
  2. `request=demo`: the text `pages.home.hero.cta` shows. Two elements hold `pages.contact.email.description`: the hero line and the email card. Every mailto anchor ends in `?subject=pages.home.hero.cta`.
  3. `program=science` alone: the text `pages.products.scienceAdvantage.hero.title` shows, the text `pages.home.hero.cta` does not, and the mailto href has no subject.
  4. Both values: both lines show.
  5. Unknown values: `request=DEMO`, `request=` (empty), `program=math`, and `request=<script>` give the generic view, and the page text holds none of the raw values.
  6. Repeated key: `request=demo&request=x` (an array) gives the generic view.
  7. Encoding: override the `getScopedI18n` mock so that `hero.cta` returns "Book a 20-min demo". Assert the href equals `mailto:support@reading-advantage.com?subject=Book%20a%2020-min%20demo`. The setup mock returns `scope.key`, so the plain mock cannot show a space or an ampersand.
  Leave the Thai check to the UX browser review role, because the mock does not change strings by locale. Add `vi.stubGlobal('IntersectionObserver', ...)` only if `HeroSection` needs it. It does not use `IntersectionObserver` today. The test mechanics follow the home test (`await Page(props)`, then `render(element)`).
- [x] 1.2 Green: set both home demo links, `hero.cta` (page.tsx:135) and `impact.cta` (page.tsx:428), to the string href `/contact?request=demo`. Add the optional prop `searchParams?: Promise<{ [key: string]: string | string[] | undefined }>` to `ContactPage`. Await it inside `ContactPage`. Do not use `useSearchParams`. Build one `mailtoHref` per spec section 1 and use it in the three mailto links. Render the purpose line, the program line, and the next-step line per spec section 1 rule (b). Render no query value. Run `pnpm --filter www-reading-advantage lint`. Run `pnpm --filter www-reading-advantage exec tsc --noEmit`. Fix every `shadcn/*` error in the files you touched. `97cda94`
  Green changed the two page.tsx files: both home demo links are now `/contact?request=demo`; `ContactPage` reads an optional `searchParams` Promise prop; only the exact strings `demo` and `science` are known; one `mailtoHref` serves the three mailto links; existing locale strings only; no new key.
  Red command after the fix: exit 0, 40 passed. App lint: exit 0, 0 errors. `tsc --noEmit`: exit 0.
  Log: `measure/runs/www_home_demo_handoff_20261212/jr-green-2638f99.log`.
- [x] 1.3 Red (gap-closing round, findings A-1 to A-4 of Review A and B-2 of Review B): strengthen contact/page.test.tsx without a production change. Assert the localized next-step line inside the hero, in order, for the demo, Science and combined arrivals (A-1). Render a resolved empty object and each generic case and assert three exact bare mailto hrefs each (A-2). Add program cases for another case, empty text and arrays (A-3). Call ContactPage directly with no cast through unknown (A-4). Add one hostile test: hostile keys and non-object props give the generic view and no raw value in any attribute or innerHTML (B-2). Each of four mutations (next step moved out of the hero, next step dropped for Science alone, generic email links redirected to /contact, program=SCIENCE accepted) must make a test fail while all tests pass on the current head. `150aa9c`
  Red command `pnpm --filter www-reading-advantage exec vitest run '(home)/page.test' 'contact/page.test' phase-4 no-gse-in-customer-copy`: exit 0, 42 passed. The contact tests now assert the hero next-step lines in order, the second next-step line inside the email card, three exact bare mailto hrefs for each generic case (also with a resolved empty object), the program cases for another case, empty text and arrays, a typed call of ContactPage without a cast, and one hostile test.
  Breakage proof: mutation m1 (next step moved out of the hero): exit 1. Mutation m2 (next step dropped for Science alone): exit 1. Mutation m3 (generic email links redirected to /contact): exit 1. Mutation m4 (program=SCIENCE accepted): exit 1. The three old mutations still fail.
  App lint: exit 0. `tsc --noEmit`: exit 0.
  Log: `measure/runs/www_home_demo_handoff_20261212/mid-red-199e64e.log`.

## Phase 2: Closeout

- [ ] 2.1 Closeout: archive the card. Push master. Report the facts changed.

Findings routed outside this card: C-1 of Review C (a Science buyer loses the demo intent at the email step) goes to a follow-up card that sends the Science link to /contact?request=demo&program=science; C-2 (five links under 44 px) belongs to group G-7 of the UX review; B-1 (a rejected searchParams Promise throws) needs no change.
