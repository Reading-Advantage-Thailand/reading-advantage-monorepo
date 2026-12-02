# Plan — Next.js 16.5 upgrade (light card)

PM queued this card on 2026-12-03 05:50. Reason, in the PM's words: "Cold Turbopack builds about 2x faster and peak build memory about 38% lower. That matters on our one shared build machine." (source: nextjs.org/blog/next-16-5, 2026-12-02)

Starts after TypeScript 7 Phase 9 AND after the Reading production cutover (P5.7), "so the cutover ships the build that was rehearsed". Out of scope: Go route handlers, `next upgrade --ci`, experimental imgOptSafeMode. Note: turbopackGc is now on by default.

## Phase 1

- [ ] 1.1 Measure the cold build time and peak memory of one large app on next 16.4.6, inside heavy-run (baseline).
- [ ] 1.2 Upgrade next to 16.5.x in every app and packages/api; lockfile updated.
- [ ] 1.3 Types, lint, tests and build pass for each app.
- [ ] 1.4 One review pass.
- [ ] 1.5 Review deploys of the six gated apps and www.
- [ ] 1.6 Measure the cold build time and peak memory of the same app on 16.5.x, inside heavy-run, and record the difference.
- [ ] 1.7 Promotion by the team, as for 16.4.6.
