# Plan — Explicit state machines

PM order 2026-11-29, from Daniel (Task dUprWVhyOUhSVk1XTFRjXw), his words: "Implicit state machines are the hidden, ad-hoc state logic scattered through your code instead of being written down as an actual state machine ... When they're implicit, the same logic is smeared across boolean flags (isLoading + isError + hasData), nested ifs, and status string checks in different files ... invalid combinations (both loading and errored, submitted and idle, refunded and still shipping, etc.) can slip through".
Started 2026-12-13: no card is in progress; vitest_5_1_upgrade_20261129 is archived (2026-12-13). Light gates: one review pass. Primary Advantage code stays last in every order (Daniel's rule for platform changes). Every role model comes from `ra-quota pick <role> --json`.

## Phase 1: Audit (report only)

Reference for UI-level machines (PM 2026-11-29): the Vercel UI SDK definePrimitive shape — one state object, an api that changes it, slots that only read it (https://github.com/vercel-labs/ui). Reference only; no dependency.
- [~] 1.1 One audit role (model from `ra-quota pick review-a --json`) finds the implicit state machines in product code, ranked by risk: money and payments; enrollment and class status; lesson and game flow; jobs and sync; multi-step forms; loading, error, and success. For each: the files, the flags or status strings, the impossible combinations the code allows today, and the explicit form (a discriminated union with one transition function or table, an exhaustive switch with `never`, or XState only where the machine is large). Primary Advantage findings are listed last. Report: measure/reports/state-machines-<date>.md.
- [ ] 1.2 Report the top 3 to the PM.

## Phase 2: Fix the top 3 (Red/Green)

- [ ] 2.1 Red: for each of the top 3, a failing test that shows an illegal combination or transition.
- [ ] 2.2 Green: the explicit machine, one transition function per machine; no behaviour change other than the illegal states becoming impossible.
- [ ] 2.3 One review pass of the Phase 2 diff.
