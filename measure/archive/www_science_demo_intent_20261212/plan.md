# Plan — Science demo intent

Track: `www_science_demo_intent_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12. Finding C-1 [Major] of Review C of `www_home_demo_handoff_20261212`.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. The reviews A and C run as roles of the Measure orchestrator. The adversarial pass, the UX browser review, the phase acceptance, and the final acceptance run as roles too. The UX browser review runs at 390 px and 1440 px in English and Thai. The roles record their results in `measure/runs/www_science_demo_intent_20261212/`. Review B is not applicable. The diff holds a constant href and no input flow. Every test runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`. No new string. No locale file change. No contact page change. No deploy.
Test command: `pnpm --filter www-reading-advantage exec vitest run science-advantage`.

## Phase 1: Point the Science links at the demo arrival [checkpoint: 9d4a70b]

- [x] 1.1 Red: edit `page.test.tsx` and `page.adversarial.test.tsx` in `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/`. `b364ee8`
  Red command `pnpm --filter www-reading-advantage exec vitest run science-advantage`: exit 1, 14 failed (the two exact href checks in page.test.tsx; the page-level href list; the key-set check; the hero and overlapping-section hrefs in en, th and zh; the request key checks; the exactly-two-Link check), 21 passed (the program key check and the visibility checks as labelled controls).
  Mutations: 19 (m1 to m8 and 11 extras), each killed on the correct state. The correct state passes 35 of 35.
  Log: `measure/runs/www_science_demo_intent_20261212/mid-red-caeab6a.log`. Tests: `red-tests.md`.
  - Three forms pin the old value. The anchor href in the setup mock is at `page.test.tsx` lines 41, 50, and 131. The locale-prefixed DOM href is at `page.adversarial.test.tsx` line 68. The `Link` prop href with a count of 2 is at `page.adversarial.test.tsx` lines 82-83.
  - In `page.test.tsx`, the anchor of `pages.products.scienceAdvantage.hero.cta` and the anchor of `pages.products.scienceAdvantage.cta.buttons.requestDemo` each have the href exactly `/contact?request=demo&program=science`. Rename the three tests whose titles name `program=science`.
  - In `page.adversarial.test.tsx`, for en, th, and zh, the link in the hero section and the link in `overlapping-section` each have the href exactly `/${locale}/contact?request=demo&program=science`.
  - Exactly 2 `Link` calls have the href `/contact?request=demo&program=science`.
  - Each /contact anchor has the query keys `program` and `request` and no other key. `getAll('request')` equals `['demo']`. `getAll('program')` equals `['science']`.
  - Both links pass `toBeVisible()` in `page.adversarial.test.tsx` in en, th, and zh.
  - Each new href check must FAIL on the current head. The exact href checks receive `/contact?program=science`. The `request` key checks receive an empty list. The visibility check and the `program` key check pass today and stay as controls.
  - Mutation list: apply each mutation alone to `page.tsx`. Each one must fail at least one test.
    - m1: the hero href reverts to the old value `/contact?program=science`.
    - m2: the closing href reverts to the old value `/contact?program=science`.
    - m3: `program` is dropped. The href is `/contact?request=demo`.
    - m4: `request` is dropped. The href is `/contact?program=science`.
    - m5: the order is `program=science&request=demo`. The href is `/contact?program=science&request=demo`.
    - m6: `request=Demo`. The href is `/contact?request=Demo&program=science`.
    - m7: an extra key `&utm=x`. The href is `/contact?request=demo&program=science&utm=x`.
    - m8: a hard-coded `/en` prefix. The href is `/en/contact?request=demo&program=science`.
  - Red applies each mutation as a temporary edit of `page.tsx`. Red runs the test command. Red restores the file with `git checkout -- <page.tsx path>`.
  - The Red commit holds test files and plan updates only. Red records the failing test of each mutation in its log and in the `handoff` field.
  - All tests pass on the current head after the Red edit, except the new href checks and the new `request` key checks.
- [x] 1.2 Green: change the two hrefs in `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx` (lines 89 and 400) to `/contact?request=demo&program=science`. Run `pnpm --filter www-reading-advantage lint`. Run `pnpm --filter www-reading-advantage exec tsc --noEmit`. `751e4e9`
  Green changed exactly 2 lines of page.tsx: the hero and closing hrefs now `/contact?request=demo&program=science`.
  Red command after the fix: exit 0, 35 passed. App lint: exit 0. `tsc --noEmit`: exit 0.
  Log: `measure/runs/www_science_demo_intent_20261212/jr-green-73ada24.log`.

## Phase 2: Closeout

- [x] 2.1 Closeout. The Phase 1 acceptance passed at 9d4a70b. The final acceptance passed at ad10371 (`measure/runs/www_science_demo_intent_20261212/final-acceptance-ad10371.json`). The closeout role recorded the run evidence in fd2689815, archived the card and pushes master. Result: `measure/runs/www_science_demo_intent_20261212/closeout-ad10371.json`. `ad10371`
