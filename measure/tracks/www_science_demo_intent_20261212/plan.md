# Plan — Science demo intent

Track: `www_science_demo_intent_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12. Finding C-1 [Major] of Review C of `www_home_demo_handoff_20261212`.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. The reviews (A and C), the adversarial pass, the UX browser review at 390 px and 1440 px in English and Thai, the phase acceptance and the final acceptance run as roles of the Measure orchestrator and are recorded in `measure/runs/www_science_demo_intent_20261212/`; Review B is recorded as not applicable (the diff holds a constant href and no input flow). Every test runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`. No new string. No locale file change. No contact page change. No deploy.
Test command: `pnpm --filter www-reading-advantage exec vitest run science-advantage`.

## Phase 1: Point the Science links at the demo arrival

- [ ] 1.1 Red: change the pinned href in `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.test.tsx` and `page.adversarial.test.tsx` to the exact string `/contact?request=demo&program=science`. The new tests must FAIL on the current head because the page still links to `/contact?program=science`.
- [ ] 1.2 Green: change the two hrefs in `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx` (lines 89 and 400) to `/contact?request=demo&program=science`. Run the app lint. Run `tsc --noEmit`.

## Phase 2: Closeout

- [ ] 2.1 Closeout. Record the phase acceptance, the final acceptance and the run evidence in `measure/runs/www_science_demo_intent_20261212/`.
