# Plan — Managed Service article link

Track: `www_managed_service_link_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-3 (F-03) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. The reviews (A and C; B when it applies), the adversarial pass, the UX browser review at 390 px and 1440 px in English and Thai, the phase acceptance and the final acceptance run as roles of the Measure orchestrator and are recorded in `measure/runs/www_managed_service_link_20261212/`; Review B is recorded as not applicable when the diff holds no input or data flow. No new Thai string. No deploy.
Test command: `pnpm --filter www-reading-advantage test`.

## Phase 1: Repair the Managed Service article link

- [ ] 1.1 Red: create `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/internal-links.test.ts`. It reads the two EP article markdown files and the Thai segments JSON file `th/ep-programs-is-the-roi-worth-it-segments.json`, extracts internal links and the `product` metadata, and asserts each target resolves to an existing route. Normal case: the English and Thai article links, their `product` values, and the Thai segments link resolve to `/services/managed-service`. Edge case: every other internal link in the two files resolves. If the scan finds more broken links than the finding names, scope the test to the two EP article files and record the other broken links in a plan note.
- [ ] 1.2 Green: point the `product` metadata and the body link to `/services/managed-service` in both markdown files. Run the app lint command and fix each shadcn error in the touched files.
## Phase 2: Closeout

- [ ] 2.1 Closeout: archive the card. Push master. Report the facts changed.
