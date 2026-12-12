# Plan — Science demo action route

Track: `www_science_demo_link_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-1 (F-01) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. The reviews (A and C; B when it applies), the adversarial pass, the UX browser review at 390 px and 1440 px in English and Thai, the phase acceptance and the final acceptance run as roles of the Measure orchestrator and are recorded in `measure/runs/www_science_demo_link_20261212/`; Review B is recorded as not applicable when the diff holds no input or data flow. No new Thai string. No deploy.
Test command: `pnpm --filter www-reading-advantage exec vitest run science-advantage` (the whole-suite command `pnpm --filter www-reading-advantage test` stays as information only).

## Phase 1: Route the Science demo action [checkpoint: 8961412]

- [x] 1.1 Red: extend `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.test.tsx`. Normal case: render the page with `locale: 'en'`. Assert the anchor with text `pages.products.scienceAdvantage.hero.cta` has href `/contact?program=science`. Normal case: assert the anchor with text `cta.buttons.requestDemo`, the replacement `Link` where the form stood, has href `/contact?program=science`. Normal case: assert `document.querySelector('form')` and `document.querySelector('input[type=email]')` are null. Edge case: assert each `a[href^='#']` points to an id in the document. Leave the Thai check to the UX browser review role. `4106728`
  Red command `pnpm --filter www-reading-advantage exec vitest run science-advantage/page.test`: exit 1, 4 failed, 4 passed.
  The four failing tests: hero href is `#waitlist`; the replacement link is missing; a form and an email input exist; a dangling `#waitlist` anchor.
  The passing controls are the existing layout tests.
  Log: `measure/runs/www_science_demo_link_20261212/mid-red-6da7abb.log`. Tests: `red-tests.md`.
- [x] 1.2 Green: set the demo link href to the string `/contact?program=science`. Replace the `<form>` with one `Link` to the hero target. Use `cta.buttons.requestDemo`, `cta.heading`, and `cta.description`. Keep every `waitlist.*` key. Run the app lint command. Fix each shadcn error in the touched files. `8be8f10`
  Green changed only `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx`: the hero href is the string `/contact?program=science`; the inactive form is one `Link` to the same target; no new locale string.
  Red command after the fix: exit 0, 8 passed. App lint: exit 0, 0 errors. `tsc --noEmit`: exit 0.
  Whole app suite: exit 1 with ONE failure, `src/lib/__tests__/primary-page-images.test.ts`, reported by Green as present before this change (to be confirmed by Review A).
  Log: `measure/runs/www_science_demo_link_20261212/jr-green-2e8e22c.log`.
- [x] 1.3 Red: fix the contrast of the closing link (finding C-1, Major, from Review C and the UX browser review: the white label on the light rose gradient measured 2.76:1 to 3.55:1; AA needs 4.5:1). Extend page.test.tsx with a test that the closing link uses a solid background class and no gradient class, with the white label (the existing solid rose-800 style of the page gives 8.02:1). `3d7f164`
  Red command `pnpm --filter www-reading-advantage exec vitest run science-advantage/page.test`: exit 1, 3 failed (solid background, white label with no gradient, solid hover), 8 passed (the control keeps the href).
  Log: `measure/runs/www_science_demo_link_20261212/mid-red-81a1202.log`.
- [x] 1.4 Green: give the closing link the solid style and keep its label, target and size. Run the app lint. Fix each shadcn error in the touched files. `88660c5`
  Green changed one line of page.tsx (the closing link: bg-gradient-to-r from-rose-400 to-rose-600 became bg-rose-800 with text-white; hover keeps bg-rose-800 because the app palette has no darker rose).
  Command `pnpm --filter www-reading-advantage exec vitest run science-advantage`: exit 0, 20 passed. App lint: exit 0 with 0 errors. `tsc --noEmit`: exit 0.
  Log: `measure/runs/www_science_demo_link_20261212/jr-green-8ea58ae.log`.
  Known failure, not part of this card: src/lib/__tests__/primary-page-images.test.ts fails on the base commit 6da7abb7d (two Primary fixture strings do not match cells of the external brief; finding A-1 of Review A). The orchestrator reports it to the PM.
- [x] 1.5 Red (gap-closing round, finding A-3 of Review A): strengthen the contrast tests of the closing link. A white or light background at rest or on hover must fail. Assert the approved foreground and background together for each state: the rest state and the hover state must both hold the solid dark background class bg-rose-800 and the white label class text-white. The tests must keep passing on the current head, and each of two new mutations (white background at rest, white background on hover) must make a test fail. No production change. `92c6cd3`
  Red command `pnpm --filter www-reading-advantage exec vitest run science-advantage/page.test`: exit 0, 11 passed. The rest and hover contrast tests assert bg-rose-800 with text-white together and forbid every other bg-* and hover:bg-* class.
  Breakage proof: mutation m1 (closing link rest background bg-white): exit 1, two failing tests. Mutation m2 (hover:bg-white): exit 1, one failing test.
  Log: `measure/runs/www_science_demo_link_20261212/mid-red-a08c809.log`.
## Phase 2: Closeout

- [x] 2.1 Closeout. The Phase 1 acceptance passed at 8961412. The final acceptance PASSED at 17e9cdc41ac0caa9bb247ab66330311cafe903ee (final-acceptance-17e9cdc.json). The closeout role archived the card, recorded the run evidence and pushed master. Done SHA `17e9cdc` (the final acceptance head); closeout evidence commit `44b08001`.
