# Q7 decision: packages/ai TypeScript compiler API consumer

## Context

`src/__tests__/phase-0-setup.test.ts` resolves `typescript/bin/tsc` through the
TypeScript package exports. TypeScript 7.0.2 exports no `./bin/tsc` subpath. The
resolve call throws `ERR_PACKAGE_PATH_NOT_EXPORTED`, the build smoke test sees
exit 1, and the row stays red under 7.0.2. A source edit under `packages/ai/src/`
is not a TR5 fix: TR5 has no gate that proves such an edit is type-only.

## Options

A. Edit `packages/ai/src/**` to resolve the compiler binary without the exported
   subpath. This needs a source review and a new gate; TR5 has neither.
B. Pin a second TypeScript 5.9.3 install for this workspace. This breaks the
   one-compiler plan and adds an install; TR5 forbids both.
C. Record the row as `pm-decision` and defer the source edit to Phase 5.

## Default

Choose option C. Defer the `packages/ai` source edit to Phase 5. TR5 makes no
source edit and adds no install. The Phase 5 rollout replaces the compiler API
consumer after Daniel decides on the Phase 3 report. The PM can reverse this
default.
