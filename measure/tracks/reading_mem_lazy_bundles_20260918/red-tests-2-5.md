# Red record: Task 2.5 (phase-10 games, LB-2 group 3)

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14.

## Red command

`/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage exec jest __tests__/lazy-bundles'`

Exit code: 1. Eight suites ran: four failed and four passed. The command reports
110 tests: 9 failed and 101 passed. The prior 99 Task 2.1 and Task 2.2 tests pass.

## New assertions

| Test or assertion | Rule | Result at the unmodified production source | Expected value source |
|---|---|---|---|
| `lb1-static-imports`: phase 10 has no static game import | LB-2 static contract | Fails: four value edges still import the game modules | Spec FR-2; strategy sections 2 and 7 |
| `lb-closure-scan`: known game edges | Control | Passes: phase 10 reaches all four games | Current phase-10 source and strategy section 7 |
| `lb-closure-scan`: S4 | Closure contract | Fails: phase 10 has four value edges and no four dynamic edges | Strategy section 7, S4 |
| `lb2-dynamic-options`: records exactly four game `dynamic()` calls | Options contract | Fails: the phase records zero game dynamic calls | Strategy sections 2 and 3 |
| `lb2-dynamic-options`: each game uses `ssr: false` | Options contract | Fails: the expected four options do not exist yet | Spec FR-2; strategy section 2 |
| `lb2-dynamic-options`: each loading function renders content | Fallback contract | Fails: the expected four options do not exist yet | Spec FR-2; strategy sections 2 and 3 |
| `lb2-phase10-games`: Wizard vs Zombie fallback then own stub | Render and loader identity | Fails synchronously: static game rendering skips `game-loading` | Spec FR-2; strategy sections 2 and 3 |
| `lb2-phase10-games`: Rune Match fallback then own stub | Render and loader identity | Fails synchronously: static game rendering skips `game-loading` | Spec FR-2; strategy sections 2 and 3 |
| `lb2-phase10-games`: Dragon Flight fallback then own stub | Render and loader identity | Fails synchronously: static game rendering skips `game-loading` | Spec FR-2; strategy sections 2 and 3 |
| `lb2-phase10-games`: Magic Defense fallback then own stub | Render and loader identity | Fails synchronously: static game rendering skips `game-loading` | Spec FR-2; strategy sections 2 and 3 |
| Each game stub completion sends an activity-log POST and completes the phase | Behavior contract | Covered after its stub renders; passes under the temporary correct implementation | `phase10-vocabulary-matching.tsx` `handleGameComplete`; strategy section 2 |

The four game cards are selected by their level-3 headings inside the phase area.
The test asserts `game-loading` before the first await after clicking.
Each stub invokes its received `onComplete` only when clicked.

## Simulation and mutation proof

A temporary implementation changed only `phase10-vocabulary-matching.tsx`.
It used four `next/dynamic` loaders, named exports, `ssr: false`, and a
`game-loading` fallback. It was not committed.

The full lazy-bundles command passed with that temporary patch: 8 suites and
110 tests passed. Then each mutation ran alone. Every mutation failed a named test.

| Mutation | Named failing assertion |
|---|---|
| Keep a static Wizard Zombie import | Static group `phase10` and closure rule S4 |
| Change the fallback test id | Wizard Zombie case: missing `game-loading` |
| Swap Wizard Zombie and Rune Match loaders | Both corresponding game render cases fail their expected stub lookup |
| Set one game's `ssr` option to `true` | `each game dynamic() call has ssr: false` |
| Remove the Wizard Zombie `onComplete` handler | Wizard Zombie case: activity-log POST is not sent |
| Keep a game's loader pending | Wizard Zombie case: its stub never replaces `game-loading` |

After simulation and mutations, `git checkout --` restored
`phase10-vocabulary-matching.tsx`. No component source file remains changed.

Targeted ESLint exited 0. App `check-types` exited 0 with no diagnostics.
