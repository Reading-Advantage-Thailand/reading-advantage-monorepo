# Phase 4.1v Red: fixed-target runtime tests

## Contract

The runtime script accepts no database URL input. It refuses `--db-url` in both
forms, any PostgreSQL URL argument, `DATABASE_URL`, `DIRECT_DATABASE_URL`, and
non-empty `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSERVICE`,
`PGOPTIONS`, `PGSSLMODE`, or `PGPASSFILE`. Refusal returns 2 before any client
creation or event.

The script exports one frozen target:
`{ host: "localhost", port: 5544, database: "postgres", user: "postgres", password: "pw" }`.
Both database clients receive an exact deep-equal copy of that object. The script
accepts only HTTP or HTTPS bases on `localhost`, `127.0.0.1`, or `[::1]`. It
checks the demo user and article before login and writes. It preserves the
wrong-username check and the failed-case exit code.

## Final Red run

Command:

```text
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && pnpm exec jest __tests__/scripts/lazy-bundles-runtime-safety.test.ts --runInBand --verbose'
```

Exit 1: 44 tests; 33 failed; 11 passed. The failures below are expected Red
failures. The old script requires `--db-url`; the new contract refuses it.
The environment rows also require a specific refusal reason, not the old
missing-URL error.

Failed parameterized refusal names:

- `separate db-url`
- `DATABASE_URL`
- `DIRECT_DATABASE_URL`
- `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSERVICE`,
  `PGOPTIONS`, `PGSSLMODE`, `PGPASSFILE`
- `PGHOST plus PGUSER`, `PGPORT plus PGPASSWORD`
- `PGHOST empty`, `PGPORT empty`, `PGDATABASE empty`, `PGUSER empty`,
  `PGPASSWORD empty`, `PGSERVICE empty`, `PGOPTIONS empty`, `PGSSLMODE empty`,
  `PGPASSFILE empty`

Other expected Red failures:

- `refuses the exact fixed-target URL when passed as an argument`
- `missing demo user stops before login and writes`
- `missing article stops before login and writes`
- `checks the demo user and article before login and before the first write`
- `passes the exact fixed target object to both database clients`
- Allowed local base controls: `http://localhost:3111`,
  `https://127.0.0.1:3111`, and `http://[::1]:3111`
- `returns a non-zero result when an injected case fails`
- `reaches the fixture reset on a valid fixed target`

The allowed-base checks, row-order checks, failed-case check, missing-row checks,
and clean fixture control are retained no-URL checks. They fail at Red because
the old script requires `--db-url`. They pass with the temporary implementation.
The wrong-username check passes at Red and Green. It supplies the old explicit
URL and confirms that login and writes do not occur.

ESLint passed with no warnings. `check-types` passed with no diagnostics.

## Removed tests

- Removed the `pg-connection-string` import and differential URL table. Those
  tests compared parser results instead of client options.
- Removed protocol, socket, percent-escape, whitespace, encoded-alias, duplicate
  host, query override, database-name, and port parser tests. They cover the URL
  contract that Green removes.
- Removed direct `validateDatabaseTarget` tests and prior direct validator
  assertions. Green removes `validateDatabaseTarget` and
  `readDatabaseConfig`.
- Replaced old `DATABASE_URL` matching tests with refusal tests for both URL
  environment variables and every listed `PG*` variable.
- Retained and adapted the user/article checks, order checks, base rules,
  wrong-username check, failed-case exit check, and fixture reset control.

## Temporary implementation and suite proof

The temporary implementation exported frozen `FIXTURE_TARGET`, removed the
parser import and URL validator functions, refused URL and environment input
before client creation, validated the base before creating the API client, and
used the fixed object for both clients. It kept the injected `main({ argv, env,
deps })` API and row checks before login and writes.

The temporary implementation passed the whole scoped suite: 19 suites and 282
tests. The script was restored with `git checkout -- apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs`.
Production status is clean.

## Mutation proof

Each mutation was applied separately to the temporary implementation. Each
named Jest test failed. No mutation survived.

| Mutation | Named failing test |
|---|---|
| M-1 Remove `--db-url` refusal | `refuses database URL input or environment variable: separate db-url` |
| M-2 Accept `DATABASE_URL` | `refuses database URL input or environment variable: DATABASE_URL` |
| M-3 Accept `PGUSER` | `refuses database URL input or environment variable: PGUSER empty` |
| M-4 Accept `PGPASSWORD` | `refuses database URL input or environment variable: PGPASSWORD empty` |
| M-5 Pass a string to a client | `passes the exact fixed target object to both database clients` |
| M-6 Add an extra client option | `passes the exact fixed target object to both database clients` |
| M-7 Create a client before refusal | `refuses database URL input or environment variable: separate db-url` |
| M-8 Give the probe a different port | `passes the exact fixed target object to both database clients` |
| M-9 Leave `FIXTURE_TARGET` unfrozen | `passes the exact fixed target object to both database clients` |
| M-10 Accept a remote base | `validates --base http://remote.invalid:3111 before client creation` |
