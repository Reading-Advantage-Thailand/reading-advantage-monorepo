# Red record: Task 3.1 (dashboard XP chart, LB-3)

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14.

## Red command

`/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage exec jest __tests__/lazy-bundles'`

Exit code: 1. Nine suites ran: three failed and six passed. The command reports 119 tests: 6 failed and 113 passed. All 110 earlier tests pass.

## New test results

| Test ID | Rule | Result at the unchanged source | Expected value source |
|---|---|---|---|
| `lb3-xp-velocity-chart`: empty widget state | Control | Passes: the empty message renders; no chart fallback or chart stub renders. | `student-xp-velocity.tsx` empty-data branch and `WidgetShell` empty state |
| `lb3-xp-velocity-chart`: loading widget state | Control | Passes: the widget loading skeleton renders; no chart fallback or chart stub renders. | `student-xp-velocity.tsx` passes `loading`; `WidgetShell` loading state |
| `lb3-xp-velocity-chart`: data state shows fallback then chart stub | AC-5, LB-3 | Fails: `xp-chart-fallback` is absent because the widget renders the chart statically. | Spec FR-3 and AC-5; test-strategy sections 2 and 3; the current chart data mapping |
| `lb2-dynamic-options`: exactly one XP chart dynamic call | Dynamic loader contract | Fails: the widget records zero `dynamic()` calls. | Spec FR-3; test-strategy sections 2 and 3 |
| `lb2-dynamic-options`: chart dynamic call has `ssr: false` | Dynamic loader contract | Fails: the expected chart loader option does not exist. | Spec FR-3; test-strategy sections 2 and 3 |
| `lb2-dynamic-options`: chart loading option renders fixed-height content | AC-5 | Fails: the expected chart loader option does not exist. | Spec AC-5; test-strategy sections 2 and 3 |
| `lb-closure-scan`: S5 chart module exists and only widget imports it dynamically | Closure rule S5 | Fails: `student-xp-velocity-chart.tsx` does not exist. | Test-strategy section 7, S5 |
| `lb-closure-scan`: S5 widget and dashboard content have no value edge to `recharts` | Closure rule S5 | Fails: the widget has a static `recharts` value edge. | Test-strategy section 7, S5; current widget imports |
| `lb-closure-scan`: known dashboard chart edge | Control | Passes: a dashboard chart has a value edge to `recharts`. | Test-strategy section 7, known edges; current dashboard chart sources |

The closure test asserts source-file existence and non-empty import lists before absence checks. Its known-edge control remains valid before and after Green.

## Temporary implementation and breakage proof

A temporary patch split the existing chart into `components/dashboard/student-xp-velocity-chart.tsx`. It exported default `XpVelocityChart` with `data` and `unitLabel` props.

The widget used `next/dynamic`, `ssr: false`, and a `data-testid="xp-chart-fallback"` block with 200 px height and a `Skeleton`. The `Card` remained in the widget.

The full lazy-bundles command passed with the temporary patch: 9 suites and 119 tests passed. The patch was restored. No component source file remains changed or added.

| Mutation | Named test that failed |
|---|---|
| Add a static `recharts` import to `student-xp-velocity.tsx` | S5: the XP widget and dashboard content have no value edge to recharts |
| Set the chart loader option to `ssr: true` | The XP velocity chart dynamic() call has ssr: false |
| Change fallback height from 200 px to 199 px | The XP velocity chart dynamic() call has a loading function that renders a 200 px fallback |
| Add a static chart-module import to `student-dashboard-content.tsx` | S5: the XP chart module exists and only the widget imports it dynamically |
| Render no chart in the widget data state | Shows the fixed-height chart fallback before the chart stub |

Each mutation exited nonzero. The source edits were restored after each run.

## Other checks

- Targeted ESLint on the three new or changed test files: exit 0.
- App `check-types`: exit 0, no diagnostics.
