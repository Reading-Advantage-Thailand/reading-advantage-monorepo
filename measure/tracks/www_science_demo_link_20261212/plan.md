# Plan — Science demo action route

Track: `www_science_demo_link_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-1 (F-01) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. Full gates: review, adversarial, UX browser review, phase acceptance, final acceptance, closeout. No new Thai string. No deploy.
Review B: the orchestrator runs it and records not_applicable when the diff holds no input or data flow.
Test command: `pnpm --filter www-reading-advantage test`.

## Phase 1: Route the Science demo action

- [x] 1.1 Red: extend `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.test.tsx`. Normal case: render the page with `locale: 'en'`. Assert the anchor with text `pages.products.scienceAdvantage.hero.cta` has href `/contact?program=science`. Normal case: assert the anchor with text `cta.buttons.requestDemo`, the replacement `Link` where the form stood, has href `/contact?program=science`. Normal case: assert `document.querySelector('form')` and `document.querySelector('input[type=email]')` are null. Edge case: assert each `a[href^='#']` points to an id in the document. Leave the Thai check to task 1.6. `4106728`
  Red command `pnpm --filter www-reading-advantage exec vitest run science-advantage/page.test`: exit 1, 4 failed, 4 passed.
  The four failing tests: hero href is `#waitlist`; the replacement link is missing; a form and an email input exist; a dangling `#waitlist` anchor.
  The passing controls are the existing layout tests.
  Log: `measure/runs/www_science_demo_link_20261212/mid-red-6da7abb.log`. Tests: `red-tests.md`.
- [x] 1.2 Green: set the demo link href to the string `/contact?program=science`. Replace the `<form>` with one `Link` to the hero target. Use `cta.buttons.requestDemo`, `cta.heading`, and `cta.description`. Keep every `waitlist.*` key. Run the app lint command. Fix each shadcn error in the touched files. `8be8f10`
  Green changed only `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx`: the hero href is the string `/contact?program=science`; the inactive form is one `Link` to the same target; no new locale string.
  Red command after the fix: exit 0, 8 passed. App lint: exit 0, 0 errors. `tsc --noEmit`: exit 0.
  Whole app suite: exit 1 with ONE failure, `src/lib/__tests__/primary-page-images.test.ts`, reported by Green as present before this change (to be confirmed by Review A).
  Log: `measure/runs/www_science_demo_link_20261212/jr-green-2e8e22c.log`.
- [ ] 1.3 Review A (correctness): audit the diff for plan compliance and defects. Fix each High finding or stop.
- [ ] 1.4 Review C (route and user flow): audit the demo route wiring. Fix each High finding or stop.
- [ ] 1.5 Adversarial tests: add risk-based attack tests for the changed path. Fix each failure or stop.
- [ ] 1.6 UX browser review: check 390 px and 1440 px in English and Thai. Confirm the opened URL carries `program=science` and the contact page returns HTTP 200.
- [ ] 1.7 Phase acceptance: accept Phase 1 on its frozen head. Record the head sha on the phase line.
- [ ] 1.8 Final acceptance: accept the track on its final head. Record the head sha on this line.
- [ ] 1.9 Closeout: archive the card. Push master. Report the facts changed.
