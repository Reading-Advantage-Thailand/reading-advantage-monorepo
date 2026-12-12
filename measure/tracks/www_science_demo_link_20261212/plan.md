# Plan — Science demo action route

Track: `www_science_demo_link_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-1 (F-01) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. Full gates: review, adversarial, UX browser review, phase acceptance, final acceptance, closeout. No new Thai string. No deploy.
Test command: `pnpm --filter www-reading-advantage test`.

## Phase 1: Route the Science demo action

- [ ] 1.1 Red: write a failing vitest test. It asserts the demo target exists with Science selected. It asserts no handler-less form remains in the path.
- [ ] 1.2 Green: route the demo action to contact with Science selected. Remove the inactive form from the path. Reuse existing locale strings.
- [ ] 1.3 Review A (correctness): audit the diff for plan compliance and defects. Fix each High finding or stop.
- [ ] 1.4 Adversarial tests: add risk-based attack tests for the changed path. Fix each failure or stop.
- [ ] 1.5 UX browser review: check 390 px and 1440 px in English and Thai. Confirm arrival shows Science selected.
- [ ] 1.6 Phase acceptance: accept Phase 1 on its frozen head. Record the head sha on the phase line.
- [ ] 1.7 Final acceptance: accept the track on its final head. Record the head sha on this line.
- [ ] 1.8 Closeout: archive the card and push master. Report the facts changed.
