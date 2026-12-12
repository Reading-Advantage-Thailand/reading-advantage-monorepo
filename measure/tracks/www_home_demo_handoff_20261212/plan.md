# Plan — Home demo handoff

Track: `www_home_demo_handoff_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-2 (F-02) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. The reviews (A and C; B when it applies), the adversarial pass, the UX browser review at 390 px and 1440 px in English and Thai, the phase acceptance and the final acceptance run as roles of the Measure orchestrator and are recorded in `measure/runs/www_home_demo_handoff_20261212/`; Review B is recorded as not applicable when the diff holds no input or data flow. No new Thai string. No deploy.
Test command: `pnpm --filter www-reading-advantage test`.

## Phase 1: Keep the home demo purpose at contact

- [ ] 1.1 Red: extend `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.test.tsx`. Normal case: assert the home demo link href is `/contact?request=demo`. Edge case: assert other home calls to action keep their hrefs. Create `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.test.tsx`. Normal case: render contact with `request=demo` and `program=science`. Assert the page reads `request` and shows the next step. Edge case: render contact without a query and assert the generic contact view. Assert the mailto action carries a subject.
- [ ] 1.2 Green: set the home demo link href to `/contact?request=demo`. Read `request` and `program` from the query in `contact/page.tsx` and its caller. Show the next step on arrival. Set the mailto subject to the existing locale label `pages.home.hero.cta` from `apps/www-reading-advantage/src/locales/pages/home.ts`. Run the app lint command. Fix each shadcn error in the touched files.
## Phase 2: Closeout

- [ ] 2.1 Closeout: archive the card. Push master. Report the facts changed.
