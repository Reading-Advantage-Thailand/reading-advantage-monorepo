# Red record: Task 4.1t

## Scope

Phase base, role base, and baseline SHA: `24ff855d5286c7ccf57bdfa0676d086ba74dc5a3`.
The plan marker is already committed. I changed no production source.

The working tree contained unrelated user edits and untracked files before this task. I left them unchanged. The dirty paths were outside this track, except the existing Measure state supplied by the orchestrator.

## Runtime safety contract

A disposable database URL must include an explicit port other than 5432. Its database name must be `postgres` or start with `ra-lazy-`. The accepted control URL is `postgresql://postgres:pw@localhost:5544/postgres`. The server must ignore `PGPORT` and `PGDATABASE` when either URL field is absent.

`main({ argv, env, deps })` must refuse a remote `--base` before creating an API client. It must refuse a non-demo username before login or fixture writes. It returns 1 when injected `runCases` reports a failure; setup refusals return 2.

## Tests added

### A3-1 / B3-1 — database target

`refuses missing explicit port regardless of PG environment defaults`
`refuses missing explicit database regardless of PG environment defaults`
`refuses default PostgreSQL port regardless of PG environment defaults`
`refuses non-disposable database name regardless of PG environment defaults`
`accepts the explicit postgres disposable fixture control`

The fixture-name rule is explicit above. The test keeps the requested control URL accepted.

### B3-2 — runtime entry point

`validates --base host and scheme before creating a remote API client: https://db.example.com:3111`
`validates --base host and scheme before creating a remote API client: http://db.example.com:3111`
`refuses a wrong --username before login or any fixture write`
`returns a non-zero result when an injected case fails`

The main behavior is: remote API creation never occurs; the injected client records no event; rejected setup returns 2; a failed case returns 1.

### A3-2 — Back save and fade

`starts Back prefetch before fade and restores visible content after true`
`starts Back prefetch before fade and restores visible content after false`
`starts Back prefetch before fade and restores visible content after rejected`

Each case checks that phase 3 prefetch starts on the click, before timers advance, and checks visible phase content after the save flow.

### A3-3 — phase props and phase 14

`passes phase identity, content, and completion to phase <n>, then saves its user and article IDs` runs for phases 2 through 14. The stub now reads props passed to itself. It reports article identity, callback type, and received properties. Phase 14 is in the table.

### A3-4 — non-blocking Skip chunk

`does not wait for the phase-14 chunk before Skip destination and lesson save` holds phase 14 unresolved and checks the destination and lesson PUT first.

## Mutation derivation

The reports identify R3 and R4 as wrong chat and summary props, R16 and R17 as delayed Back/Start prefetch, R20 as awaiting the Skip chunk, and R21 as invisible Back content. The new tests are intended to catch R3/R4 through received props, R16/R17 through immediate target calls, R20 through the pending chunk, and R21 through restored opacity.

Review `review-a-duel-6c603aa.json` identifies X11 as returning zero after a failed case and X12 as disabling the local-base check. The new main tests assert a nonzero failure result and refuse both HTTP and HTTPS remote bases. The separate review identifies B3-1: default port/database resolution via `PGPORT` and `PGDATABASE`; the new URL table tests these refusals.

The reports provide mutation descriptions, not reproducible mutation edit scripts. No mutation replay is claimed in this record.

## Verification

The runtime safety test lives at `apps/reading-advantage/__tests__/scripts/lazy-bundles-runtime-safety.test.ts`. There is one copy.

The final Red command ran through the required heavy runner. Jest exited 1. It ran 19 suites: 18 passed and 1 failed. It ran 266 tests: 262 passed and 4 failed.

The four expected failures are:

| Finding | Failing test |
|---|---|
| A3-1 / B3-1 | `refuses missing explicit port regardless of PG environment defaults` |
| A3-1 / B3-1 | `refuses missing explicit database regardless of PG environment defaults` |
| A3-1 / B3-1 | `refuses default PostgreSQL port regardless of PG environment defaults` |
| A3-1 / B3-1 | `refuses non-disposable database name regardless of PG environment defaults` |

The B3-2 tests pass at HEAD. The tests for A3-2, A3-3, and A3-4 also pass at HEAD. They are guards for the named mutations. The next round must prove them with mutation runs.

ESLint exited 0 with 20 `require()` warnings. `check-types` exited 0.

## Temporary implementation proof

I temporarily changed only `scripts/lazy-bundles-runtime-check.mjs`. The validator required an explicit port other than 5432 and a database named `postgres` or prefixed `ra-lazy-`. It rejected an invalid database target, a remote base, and a non-demo username before login or writes. The existing `main` returned 1 for a failed case.

With this temporary implementation, the full targeted set passed: 19 suites and 266 tests. I restored the script with `git checkout -- apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs`. The runtime script and lesson progress bar have no production changes.

Green notes: enforce the database rule before creating the database client. Reject remote `--base` before creating the API client. Reject a wrong username before writes. Keep the existing non-zero failure result. Do not change the bar for this Red task; its tests pass at HEAD and need mutation proof.

The disposable database rule is exact: explicit port, port is not 5432, and database name equals `postgres` or begins `ra-lazy-`. The accepted control is `postgresql://postgres:pw@localhost:5544/postgres`. Missing port or database must fail even when `PGPORT` or `PGDATABASE` supplies a value.

## Mutation proof

Each mutation ran through the target Jest command. Each mutation failed its named test. The runtime mutations used the temporary validator described above. The bar mutations used the unchanged production validator and bar.

| Mutation | Derived breakage | Catching test |
|---|---|---|
| R3 | Give phase 13 the wrong article prop, based on the report’s wrong chat/article wiring. | `passes phase identity, content, and completion to phase 13, then saves its user and article IDs` |
| R4 | Give phase 14 the user ID as its article ID, based on the report’s summary data mutation. | `passes phase identity, content, and completion to phase 14, then saves its user and article IDs` |
| R16 | Delay Back target prefetch until after the fade begins. | `starts Back prefetch before fade and restores visible content after true`; `...after false`; `...after rejected` |
| R17 | Delay Start target prefetch. | `starts Start destination prefetch before the fade`; `starts phase 2 prefetch before the new-lesson POST` |
| R20 | Await the phase 14 chunk before Skip proceeds. | `does not wait for the phase-14 chunk before Skip destination and lesson save` |
| R21 | Omit the successful Back fade reset. | `starts Back prefetch before fade and restores visible content after true`; `...after false` |
| X11 | Return zero when `runCases` reports failure. | `returns a non-zero result when an injected case fails` |
| X12 | Disable the local server check. | `validates --base host and scheme before creating a remote API client: http://db.example.com:3111`; same test with `https://db.example.com:3111` |
| Wrong username | Remove the username refusal. | `refuses a wrong --username before login or any fixture write` |
| Port 5432 | Permit the default PostgreSQL port. | `refuses default PostgreSQL port regardless of PG environment defaults` |
| Missing database | Permit a URL with no database and no environment default. | `refuses a missing database name without environment defaults` |
| PGPORT fallback | Permit a URL with no explicit port. | `refuses missing explicit port regardless of PG environment defaults` |
| PGDATABASE fallback | Permit the environment database to fill an omitted path. | `refuses missing explicit database regardless of PG environment defaults` |

The restored Red run exited 1: 19 suites (18 passed, 1 failed), 268 tests (263 passed, 5 failed). All five failures cover the disposable database rule. The mutation run ended with an empty app status after it restored both production files.
