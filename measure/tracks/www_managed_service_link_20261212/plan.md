# Plan — Managed Service article link

Track: `www_managed_service_link_20261212`. Outcome: www-ux-review.
Source: PM order 2026-12-12, finding G-3 (F-03) of the www UX review.
Spec: `spec.md` of this card.

Rules: TDD Red then Green. Reviews A and C run as roles of the Measure orchestrator. The adversarial pass runs as a role of the Measure orchestrator. The UX browser review runs at 390 px and 1440 px in English and Thai. The phase acceptance and the final acceptance run as roles of the Measure orchestrator. They are recorded in `measure/runs/www_managed_service_link_20261212/`. Review B does not apply: this card changes path text and holds no input flow. No new Thai string. No deploy.
Test command: `pnpm --filter www-reading-advantage exec vitest run internal-links`.

## Phase 1: Repair the Managed Service article link

- [~] 1.1 Red: create `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/internal-links.test.ts`. The test reads the targets as follows. In each Markdown file it reads the `product` value. In each Markdown body it reads each Markdown link target. It reads each bold span that starts with `/`. In the segments file it reads each token that starts with `/` in each `text` value. It skips `coverImage` and `imageDescription`. An internal path matches `^/[a-z0-9-]+(/[a-z0-9-]+)*$` after the test trims `*`, `(`, `)`, `.`, and `,`. The route set comes from the `page.tsx` files under `apps/www-reading-advantage/src/app/[locale]/(marketing)`. The test drops each `(group)` segment, drops the `[locale]` segment, and lets each `[param]` segment match one path segment. The test checks plain paths without a locale prefix, as `ProductCTA` (the `Link` of `@/locales/navigation`) and the sibling post `en/the-paperwork-trap.md:68` do.
  Normal case: the English and Thai article paths, their `product` values, and the Thai segments path resolve to `/services/managed-service`. Edge cases:
  1. A bold path resolves after the trim of `**` (en line 122).
  2. A path after Thai text in a JSON `text` value is found (segments line 31).
  3. `coverImage` is skipped.
  4. A path `/blog/some-slug` resolves through `/blog/[slug]` as a positive control.
  5. The test collects one line `<file>: <path>` for each unresolved path, and asserts that the list equals `[]`.
- [ ] 1.2 Green: point the `product` metadata and the body path to `/services/managed-service` in both Markdown files and in `th/ep-programs-is-the-roi-worth-it-segments.json`. In each of the three files, change only the path text. Run `pnpm --filter www-reading-advantage lint`. Fix every `shadcn/*` error in the files you touched.

## Phase 2: Closeout

- [ ] 2.1 Closeout: archive the card. Push master. Report the facts changed. List the Thai promo video `public/videos/day44-ep-programs-is-the-roi-worth-it-th.mp4` as unchanged.
