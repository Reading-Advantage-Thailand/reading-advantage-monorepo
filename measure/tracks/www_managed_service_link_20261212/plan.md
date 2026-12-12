# Plan — Managed Service article link

Track: `www_managed_service_link_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-3 (F-03) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. Full gates: review, adversarial, UX browser review, phase acceptance, final acceptance, closeout. No new Thai string. No deploy.
Review B: the orchestrator runs it and records not_applicable when the diff holds no input or data flow.
Test command: `pnpm --filter www-reading-advantage test`.

## Phase 1: Repair the Managed Service article link

- [ ] 1.1 Red: create `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/internal-links.test.ts`. It reads the two EP article markdown files, extracts internal links and the `product` metadata, and asserts each target resolves to an existing route. Normal case: the English and Thai article links and `product` values resolve to `/services/managed-service`. Edge case: every other internal link in the two files resolves. If the scan finds more broken links than the finding names, scope the test to the two EP article files and record the other broken links in a plan note.
- [ ] 1.2 Green: point the `product` metadata and the body link to `/services/managed-service` in both markdown files. Run the app lint command and fix each shadcn error in the touched files.
- [ ] 1.3 Review A (correctness): audit the diff for plan compliance and defects. Fix each High finding or stop.
- [ ] 1.4 Review C (route and user flow): audit the article link and route wiring. Fix each High finding or stop.
- [ ] 1.5 Adversarial tests: add risk-based attack tests for the changed path. Fix each failure or stop.
- [ ] 1.6 UX browser review: check 390 px and 1440 px in English and Thai. Confirm the link reaches the service page.
- [ ] 1.7 Phase acceptance: accept Phase 1 on its frozen head. Record the head sha on the phase line.
- [ ] 1.8 Final acceptance: accept the track on its final head. Record the head sha on this line.
- [ ] 1.9 Closeout: archive the card. Push master. Report the facts changed.

Notes for the orchestrator: `th/ep-programs-is-the-roi-worth-it-segments.json` also holds `/products/managed-services`. It is outside the two files of this card. The full-post scan may name further broken links. Record each in this section.
