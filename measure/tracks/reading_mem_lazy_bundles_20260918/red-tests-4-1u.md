# Red tests: Task 4.1u

## Failing tests

The targeted Red command exited 1. The final suite ran 81 tests: 71 passed and 10 failed.

- `uses only the validated argv database fields for every database client`: clients receive a connection string rather than validated fields.
- `refuses the p%6f database alias before creating any client`: the validator accepts the ambiguous path and creates clients.
- The differential rows fail for the A4-1 URL, encoded database paths, and raw whitespace.
- `passes only validated connection fields to clients for p%6f database path`: clients are created for a refused target.
- `passes only validated connection fields to clients for postgres control`: clients receive the raw URL.

The parser differential table has 46 URL forms. It includes controls, encoded hosts, ports, database names, users, and query keys; duplicate keys; whitespace; plus signs; IPv6; host boundary cases; empty paths; Unicode; and malformed path forms.

## Rule for Green

Reject raw whitespace in the URL and percent signs in the database path. Reject escapes that change the decoded host, port, user, or database. Use one validated representation for both the validator and database clients. Refuse invalid targets before calling `createClient`.

For every accepted URL, compare effective `host`, `port`, `database`, and `user` with the installed `pg-connection-string` parser. Require a local host, a non-default port, and `postgres` or a `ra-lazy-` database.

## Lint and types

ESLint on the test file exited 0 with no warnings. `check-types` exited 0 with no diagnostics.

## Temporary implementation and mutation proof

The temporary edit used `pg-connection-string` to derive client fields and added whitespace and percent-path rejection. The track suite ran 19 suites and 318 tests. It passed 316 tests and failed 2. The failures were the client-field assertions. This is not a Green pass.

The six mutations ran in one scripted loop. M-a exited 0 and survived. M-b failed the differential test on raw tabs and spaces. M-c failed the client-field assertions. M-d failed the encoded database rows. M-e failed the encoded duplicate-host test. M-f failed the zero-client refusal test.

The M-a run preceded the standalone `p%6fstgres` differential row. That row now fails at the unchanged implementation. Replay M-a after Green.

The temporary production edit was restored with `git checkout -- apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs`. The production file has no worktree change.
