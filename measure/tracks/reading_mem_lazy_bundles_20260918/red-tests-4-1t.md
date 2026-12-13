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

The changed test suites ran once through the required heavy runner. This run used the test revision before three assertion corrections. Jest exited 1 with 2 suites, 4 failed, and 90 passed (94 total). ESLint exited 0 with 20 `require()` warnings. `check-types` exited 0.

The four failures included test-authoring defects. The safety probe did not import `validateDatabaseTarget`. The Back test asserted phase 4 rather than the destination phase. The Skip test started at phase 1, which has no Skip button. I corrected these assertions after the run.

I did not rerun the changed tests. The final revision's expected Red failures and passing controls remain unverified. The run therefore does not prove the final test revision fails only for the requested product defects.
