# Final acceptance record: Phase 1 criteria

Track: `reading_standard_base_20261126`. The five criteria come from `spec.md`.
This record is not complete until P4.8 passes.

## AC-1 The review URL serves the build with the demo seed

The lesson page shows the image, audio, translation, and questions on the
review service. The seed check and the browser evidence cover the local
review image. The PM runs the review deploy in P4.8.

Links:

- [checks/seed-acceptance.sh](checks/seed-acceptance.sh)
- [child-browser-evidence.md](child-browser-evidence.md)
- [plan.md](plan.md), task P2.10 (approved demo cover image and lesson audio)

## AC-2 No endpoint accepts an XP amount from the browser

An authority test proves the rule for each controller family. The families
are games, flashcards, rating, and activity log. The rating family covers
question and story controllers.

Links:

- [games-authority.test.ts](../../../apps/reading-advantage/__tests__/xp-authority/games-authority.test.ts)
- [flashcards-authority.test.ts](../../../apps/reading-advantage/__tests__/xp-authority/flashcards-authority.test.ts)
- [questions-authority.test.ts](../../../apps/reading-advantage/__tests__/xp-authority/questions-authority.test.ts)
- [stories-questions-authority.test.ts](../../../apps/reading-advantage/__tests__/xp-authority/stories-questions-authority.test.ts)
- [activity-log-authority.test.ts](../../../apps/reading-advantage/__tests__/xp-authority/activity-log-authority.test.ts)
- [xp-surface.md](xp-surface.md)

## AC-3 The four app gates finish with named failures

Each gate finished. Each failure-name file is a subset of its baseline.
`new_names=0` for all four comparisons.

| Gate | Exit | Baseline subset | Evidence |
| --- | --- | --- | --- |
| `test` | 0 | `new_names=0` | [gates/test.log](gates/test.log), [gates/test.txt](gates/test.txt) |
| `check-types` | 0 | `new_names=0` | [gates/check-types.log](gates/check-types.log), [gates/check-types.txt](gates/check-types.txt) |
| `lint` | 0 | `new_names=0` | [gates/lint.log](gates/lint.log), [gates/lint.txt](gates/lint.txt) |
| `build` | 0 | `new_names=0` | [gates/build.log](gates/build.log), [gates/build.txt](gates/build.txt) |

Links:

- [gates/](gates/)

The build first exit was 1 on a one-time Next.js security-upgrade notice. The
retry exited 0. Both transcripts are in `gates/`.

## AC-4 Every surface has a decision in the surface list

The surface list records a decision for each row.

Links:

- [surface.tsv](surface.tsv)

## AC-5 The team did the review deploy and changed no production service

The PM runs the review deploy in P4.8. The record must name the deployed
commit, the review URL, the browser checks, and the production traffic check.
This record is not complete until P4.8 passes.

Links:

- [plan.md](plan.md), task P4.8
