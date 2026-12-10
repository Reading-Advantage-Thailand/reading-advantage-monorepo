# Red tests: the account adapter (track 2)

Result: RED, as expected. The command exits 1. Six test files fail to load.

## Command

```bash
pnpm --filter @reading-advantage/auth exec vitest run src/__tests__/account-adapter
```

Run from the repository root.

## Why every file fails

The tests import `packages/auth/src/account-adapter/index.ts`. That module does not exist until track 2 writes it. Vitest reports `Cannot find module '../../account-adapter/index.js'` for each file.

The spec (task 1.7) asks for a stub that throws `NotImplemented`. The PM order of 2026-12-10 forbids production code in track 1. A stub is production code. The tests therefore point at the future path. Track 2 creates the module and turns the tests green.

## Test files

| File | Rule ids | What the adapter must do | Failing reason |
|---|---|---|---|
| `mode-selection.test.ts` | SES-1, SES-9 | Select `local` or `directory` from `AUTH_ACCOUNT_STORE`, default `local`, refuse an unknown value. Name the cookie `__Secure-ra_session` on `.reading-advantage.com` in production directory mode; use `ra_session` outside production; keep `session_token` in local mode. Return pool sizes 2 and 1. | Module not found. |
| `session-lifecycle.test.ts` | SES-2, SES-3, SES-4, SES-6, SES-7 | Return a 32-byte hex token, store only its SHA-256 hash, enforce the student idle and 17:00 rules, one device, the 7-day staff life, the 10-session cap, sign-out with the same domain, and one directory query per request that fails closed. | Module not found. |
| `access-and-seats.test.ts` | ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, MEM-1, SEAT-1, SEAT-2, SEAT-4, SEAT-5 | Apply the membership, licence and seat rule per subject; scope ADMIN by membership; lock the licence row; refuse at capacity; keep one seat per person, subject and term; release a seat; share one English seat between Primary and Reading. | Module not found. |
| `username-claims.test.ts` | USR-1, USR-2, USR-4 | Check a name in every program without case, refuse a collision and audit it, never merge people, refuse the `staff-` prefix, store the name in lower case. | Module not found. |
| `code-only-sessions.test.ts` | SES-5, SES-10 | Create a `code_only` session from a class code, open only pages that allow it, open only its own class and program, and never gain strength. | Module not found. |
| `rate-limit-and-audit.test.ts` | SES-10, SES-13, MEM-1 | Expose `login`, `logout`, `getCurrentUser`, `requireUser`, `requireRole`, `changePassword`. Count username and IP as two buckets; refuse before the password check; write audit rows with no token and no password; verify the current password before a change. | Module not found. |

## Run output

The new folder:

```
 Test Files  6 failed (6)
      Tests  no tests
```

The full `packages/auth` suite:

```
 Test Files  6 failed | 37 passed | 3 skipped (46)
      Tests  361 passed | 9 skipped (370)
```

Only the six new files fail. Every existing file passes.

The auth route tests of `packages/api`:

```
 Test Files  2 passed (2)
      Tests  30 passed (30)
```

## Test design

The tests pass a mocked directory port as `db`. Each method is a `vi.fn()`. The tests use no Postgres and no secret. The port carries the rows of the fixture `two-school-set.json` for the access, seat, username and code-only cases.

Track 2 adds these members beyond the six of SES-13: `checkAccess`, `assignSeat`, `releaseSeat`, `claimUsername`. The spec rules ACC, SEAT and USR need a surface that tests can call. The module also exports `resolveAccountStore`, `resolveSessionCookie`, `directoryPoolMax` and `AccountAdapterError`.

## Places where the spec or the fixture looked wrong

- USR-3 asks for a student username of two words and two digits. The fixture names read `fixture.<word>.<word>` and hold no digits. The tests do not test USR-3 against the fixture. The fixture and USR-3 differ.
- The fixture marks a released seat with `status: "released"` and an `ends_on` day. SEAT-1 and SEAT-4 name a `released_at` field. The tests pass the fixture rows through the port, so the adapter must accept the fixture shape. The spec should name the stored field that the fixture uses.
- The fixture session `ses_a_code_only_0001` ends at 17:00 on 2026-12-08. The code-only tests set the adapter clock to that morning, so the session is live.
