# Plan — Managed Service article link

Track: `www_managed_service_link_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-3 (F-03) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. Reviews A and C run as roles of the Measure orchestrator. The adversarial pass runs as a role of the Measure orchestrator. The UX browser review runs at 390 px and 1440 px in English and Thai. The phase acceptance and the final acceptance run as roles of the Measure orchestrator. They are recorded in `measure/runs/www_managed_service_link_20261212/`. Review B does not apply: this card changes path text and holds no input flow. No new Thai string. No deploy.
Test command: `pnpm --filter www-reading-advantage exec vitest run internal-links`.

## Phase 1: Repair the Managed Service article link [checkpoint: 011a360]

- [x] 1.1 Red: create `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/internal-links.test.ts`. The test reads the targets as follows. In each Markdown file it reads the `product` value. In each Markdown body it reads each Markdown link target. It reads each bold span that starts with `/`. In the segments file it reads each token that starts with `/` in each `text` value. It skips `coverImage` and `imageDescription`. An internal path matches `^/[a-z0-9-]+(/[a-z0-9-]+)*$` after the test trims `*`, `(`, `)`, `.`, and `,`. The route set comes from the `page.tsx` files under `apps/www-reading-advantage/src/app/[locale]/(marketing)`. The test drops each `(group)` segment, drops the `[locale]` segment, and lets each `[param]` segment match one path segment. The test checks plain paths without a locale prefix, as `ProductCTA` (the `Link` of `@/locales/navigation`) and the sibling post `en/the-paperwork-trap.md:68` do. `0db6c08`
  Red command `pnpm --filter www-reading-advantage exec vitest run internal-links`: exit 1, 1 failed (F-1: five unresolved lines, each `/products/managed-services`: en `product` and bold path, th `product` and bold path, the th segments token), 13 passed (the route set, the read rule and the resolver negative controls as labelled controls).
  Mutations: m1 to m12 and 15 own mutations run for real and reverted. Fixing one of the five fails only F-1 and names the four left. The Green state passes 14 of 14.
  Log: `measure/runs/www_managed_service_link_20261212/mid-red-fa82e20.log`. Tests: `red-tests.md`.
  Normal case: the English and Thai article paths, their `product` values, and the Thai segments path resolve to `/services/managed-service`. Edge cases:
  1. A bold path resolves after the trim of `**` (en line 122).
  2. A path after Thai text in a JSON `text` value is found (segments line 31).
  3. `coverImage` is skipped.
  4. A path `/blog/some-slug` resolves through `/blog/[slug]` as a positive control.
  5. The test collects one line `<file>: <path>` for each unresolved path, and asserts that the list equals `[]`.
- [x] 1.2 Green: point the `product` metadata and the body path to `/services/managed-service` in both Markdown files and in `th/ep-programs-is-the-roi-worth-it-segments.json`. In each of the three files, change only the path text. Run `pnpm --filter www-reading-advantage lint`. Fix every `shadcn/*` error in the files you touched. `1cb6e8c`
  Green changed five path words in three files: en md lines 7 and 122, th md lines 7 and 96, th segments json line 31. `/products/managed-services` became `/services/managed-service`. The word diff shows only those five words.
  Red command after the fix: exit 0, 14 passed. App lint: exit 0. `tsc --noEmit`: exit 0. Blog tests: exit 0.
  The Thai promo video `public/videos/day44-ep-programs-is-the-roi-worth-it-th.mp4` is unchanged.
  Log: `measure/runs/www_managed_service_link_20261212/jr-green-7236afe.log`.

## Phase 2: Closeout

- [x] 2.1 Closeout. The Phase 1 acceptance passed at 011a360. The final acceptance passed at 7d2cdad (`measure/runs/www_managed_service_link_20261212/final-acceptance-7d2cdad.json`). The closeout role recorded the run evidence, archived the card and pushes master. The Thai promo video `public/videos/day44-ep-programs-is-the-roi-worth-it-th.mp4` is unchanged. Result: `measure/runs/www_managed_service_link_20261212/closeout-7d2cdad.json`. `7d2cdad`
