# Red record: Task 4.1s (partial)

## Scope and evidence

The phase base and role base are `6a90c95078baecc8752abb1611f75297c8738f6c`.
The plan marker commit is `83840531c`.

This round added safety fixtures for duplicate `host` and `hostaddr` values, remote overrides, a non-Postgres scheme, Unix sockets, and a username override. It added a `main` dependency-injection contract probe. It also changed the Phase 4 parity fixture so `id` differs from `vocabulary`.

The requested `main` export contract is `main({ argv, env, deps })`. The dependencies must inject the database client factory, login/API client, and browser. The current script exports `main(cfg, { argv, env })`, so the new contract probe fails before it can verify side effects.

## Red test command

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && pnpm exec jest __tests__/lazy-bundles/lb1-lesson-progress-bar.test.tsx __tests__/lazy-bundles/lb5-lodash-parity.test.ts __tests__/scripts/lazy-bundles-runtime-safety.test.ts --runInBand --silent'
```

The command exited 1. It ran 3 suites and 52 tests. Eight tests failed and 44 passed. The failures show current runtime-guard bypasses and the missing injected `main` API.

| Finding | Failing test | Current failure |
|---|---|---|
| B2-1/A2-1 | `refuses duplicate host with a remote last value before accepting the target` | `validateFixtureSafety` accepted the duplicate host. |
| A2-1 | `refuses mixed duplicate hostaddr before accepting the target` | `validateFixtureSafety` accepted duplicate hostaddr. |
| A2-1 | `refuses local first hostaddr and remote last hostaddr before accepting the target` | `validateFixtureSafety` accepted a remote last hostaddr. |
| A2-1 | `refuses non-Postgres protocol before accepting the target` | `validateFixtureSafety` accepted an HTTP URL. |
| A2-1 | `refuses Unix socket host query before accepting the target` | `validateFixtureSafety` accepted a socket override. |
| A2-1 | `refuses Unix socket URL form before accepting the target` | `validateFixtureSafety` accepted a socket URL. |
| A2-1 | `refuses username override before accepting the target` | `validateFixtureSafety` accepted a username override. |
| A2-2/B2-3 | `exports main with injected argv, env, and dependencies for a no-write refusal test` | The current `main` does not accept the injected API shape. |

These added cases passed because the behavior already holds: `shows the Back destination after a successful save when its prefetch resolves false`; `does not advance after a failed Next save`; Phase 4 parity with non-matching `id` and `vocabulary`.

## Verification

Targeted Jest: 3 suites; 8 failed, 44 passed; exit 1.
Targeted `check-types`: exit 0 with no diagnostics.
Targeted ESLint: exit 0; 0 errors and 13 existing `require()` warnings.

I did not run the complete requested test set. I did not run a temporary Green implementation. I did not run mutation proofs. Those results are not claimed.

## Remaining Red gaps

The broad `main` behavioral test is incomplete. It does not yet assert zero writes, logins, or database deletes for rejected hosts and missing rows. It does not test the valid control path or validation-before-connect.

The Back/Next/Skip additions are incomplete. The tests do not yet cover every save/prefetch rejection timing, every phase callback and identifier, both Skip/Back click orders, duplicate Skip clicks, Skip failure recovery, 500 ms control recovery, or exact Skip payloads.

The tests do not yet prove boundary remount after phase change. They do not prove the reload action through the runtime path. B2-8 cleanup is not done.

I did not run the mutations M1-M16 or N1-N16 against a temporary implementation. No mutation result is claimed.
