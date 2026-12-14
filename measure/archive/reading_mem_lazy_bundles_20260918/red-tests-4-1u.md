# Red tests: Task 4.1u

## Red result at HEAD without the temporary implementation

The targeted command exited 1. It ran 81 tests: 71 passed and 10 failed.

The failing test names are:

- `uses only the validated argv database fields for every database client`
- `refuses the p%6f database alias before creating any client`
- `keeps accepted target fields equal to pg parser for postgresql://postgres:pw@localhost:5544/%70ostgres`
- `keeps accepted target fields equal to pg parser for postgresql://postgres:pw@localhost:5544/%72a-lazy-x`
- `keeps accepted target fields equal to pg parser for postgresql://postgres:pw@localhost:5544/p%6fstgres`
- `keeps accepted target fields equal to pg parser for postgresql://postgres:pw@localhost:5544/p%6fstgres?application_name=lazy review`
- `keeps accepted target fields equal to pg parser for postgresql://postgres:pw@localhost:5544/` followed by a raw tab and `5544/postgres`
- `keeps accepted target fields equal to pg parser for postgresql://postgres:pw@localhost:5544/postgres?application_name=lazy review`
- `passes only validated connection fields to clients for p%6f database path`
- `passes only validated connection fields to clients for postgres control`

The differential table contains 46 URL forms. It covers control URLs, percent-encoded hosts, ports, database names, users, and query keys; duplicate keys; whitespace; plus signs; IPv6; host boundary cases; empty paths; Unicode; and malformed path forms.

## Rule for Green

Reject raw whitespace in the URL and percent signs in the database path. Reject escapes that change the decoded host, port, user, or database. Use one validated representation for the validator and both database clients. Refuse invalid targets before calling `createClient`.

For every accepted URL, compare effective `host`, `port`, `database`, and `user` with the installed `pg-connection-string` parser. Require a local host, a non-default port, and `postgres` or a `ra-lazy-` database.

## Temporary implementation

The first temporary run failed 2 of 318 tests because the test implementation placed `databaseConfig` at the argument-parser return, not the database-target validator. The client calls also retained their raw-URL options.

I anchored the temporary field parsing inside `validateDatabaseTarget` and passed that config to both clients. The full scoped suite then passed 19 suites and 319 tests.

## Mutation results

| Mutation | Failing named test |
|---|---|
| M-a: remove the percent-path rejection | `keeps accepted target fields equal to pg parser for .../%70ostgres`; also the `%72a-lazy-x` and `p%6fstgres` rows |
| M-b: remove raw-whitespace rejection | the differential rows containing the raw tab and raw space |
| M-c: pass the raw URL to clients | `uses only the validated argv database fields for every database client`; `passes only validated connection fields to clients for postgres control` |
| M-d: decode the database path in the validator | the differential rows for `%70ostgres`, `%72a-lazy-x`, and `p%6fstgres` |
| M-e: accept duplicate encoded host keys | `refuses a percent-encoded duplicate host key before creating any client` |
| M-f: create clients before validation | differential rows for invalid URL forms, including missing and encoded fields |

Each mutation exited 1 in one scripted loop. The temporary production edit was restored with `git checkout -- apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs`. Production status is clean.

ESLint and `check-types` both exited 0.
