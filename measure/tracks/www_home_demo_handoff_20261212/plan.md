# Plan — Home demo handoff

Track: `www_home_demo_handoff_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-2 (F-02) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. Full gates: review, adversarial, UX browser review, phase acceptance, final acceptance, closeout. No new Thai string. No deploy.
Review B: the orchestrator runs it and records not_applicable when the diff holds no input or data flow.
Test command: `pnpm --filter www-reading-advantage test`.

## Phase 1: Keep the home demo purpose at contact

- [ ] 1.1 Red: extend `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.test.tsx`. Normal case: assert the home demo link href is `/contact?request=demo`. Edge case: assert other home calls to action keep their hrefs. Create `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.test.tsx`. Normal case: render contact with `request=demo` and `program=science`. Assert the page reads `request` and shows the next step. Edge case: render contact without a query and assert the generic contact view. Assert the mailto action carries a subject.
- [ ] 1.2 Green: set the home demo link href to `/contact?request=demo`. Read `request` and `program` from the query in `contact/page.tsx` and its caller. Show the next step on arrival. Set the mailto subject to the existing locale label `pages.home.hero.cta` from `apps/www-reading-advantage/src/locales/pages/home.ts`. Run the app lint command. Fix each shadcn error in the touched files.
- [ ] 1.3 Review A (correctness): audit the diff for plan compliance and defects. Fix each High finding or stop.
- [ ] 1.4 Review C (route and user flow): audit the demo route wiring. Fix each High finding or stop.
- [ ] 1.5 Adversarial tests: add risk-based attack tests for the changed path. Fix each failure or stop.
- [ ] 1.6 UX browser review: check 390 px and 1440 px in English and Thai. Confirm the next step is visible on arrival.
- [ ] 1.7 Phase acceptance: accept Phase 1 on its frozen head. Record the head sha on the phase line.
- [ ] 1.8 Final acceptance: accept the track on its final head. Record the head sha on this line.
- [ ] 1.9 Closeout: archive the card. Push master. Report the facts changed.
