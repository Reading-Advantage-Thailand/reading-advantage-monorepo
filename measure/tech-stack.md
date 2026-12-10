# Tech Stack

## Contents

- [Monorepo Orchestration](#monorepo-orchestration)
- [Selected Shared Versions (post dependency_upgrade_hardening_20260607)](#selected-shared-versions-post-dependency_upgrade_hardening_20260607)
- [Core Technologies](#core-technologies)
  - [Advantage Play Kit](#advantage-play-kit)
- [Backend & Data](#backend--data)
- [Testing](#testing)
- [DevOps](#devops)
- [Workspace Structure](#workspace-structure)
- [Database Connections](#database-connections)
  - [Local topology](#local-topology)
  - [Client tuning (`packages/db/src/connection-options.ts`)](#client-tuning-packagesdbsrcconnection-optionsts)
  - [Production deployment status (as of 2026-05-25)](#production-deployment-status-as-of-2026-05-25)
  - [Verified concurrency bound](#verified-concurrency-bound)


## Monorepo Orchestration

- **Package Manager:** pnpm@11.8.0 (with `pnpm-workspace.yaml`) — selected in `pnpm11_major_migration` (post-migration state; pre-migration baseline was `pnpm@8.15.8`)
- **Task Runner / Caching:** Turborepo (`turbo.json` pipeline)
- **Build System:** Next.js (per-app, various versions consolidated during migration)

## Selected Shared Versions (post dependency_upgrade_hardening_20260607)

| Package | Selected Version | Source |
|---------|-----------------|--------|
| Next.js | 16.2.9 | Batch A (framework override) |
| React / React DOM | 19.2.7 | Batch A (framework override) |
| Vitest / @vitest/ui / @vitest/coverage-v8 | 4.1.8 | Batch B (Vitest family alignment) |
| drizzle-orm | 0.45.2 | drizzle045_major_migration |
| drizzle-kit | ^0.31.7 | drizzle045_major_migration |
| drizzle-zod | ^0.7.0 | drizzle045_major_migration |
| ai | ^5.x | ai_sdk_major_migration |
| @ai-sdk/openai | ^2.x | ai_sdk_major_migration |
| @ai-sdk/google | ^2.x | ai_sdk_major_migration |
| @ai-sdk/google-vertex | ^3.x | ai_sdk_major_migration |
| jest | ^30.2.0 | jest30_major_migration |
| jest-environment-jsdom | ^30.2.0 | jest30_major_migration |
| @types/jest | ^30.0.0 | jest30_major_migration |

## Core Technologies

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Language | TypeScript 7.0.2 (native CLI) | One default compiler; unified `tsconfig.json` in shared config package |
| Frontend Framework | React 19.2.7 | Consolidated target — aligned via pnpm.overrides (Batch A) |
| Meta-Framework | Next.js 16.2.9 | All apps are Next.js; aligned via pnpm.overrides (Batch A) |
| Styling | Tailwind CSS 3–4 | All apps use Tailwind; unified config in shared package |
| UI Components | Radix UI + shadcn/ui | Common across all apps; extracted to `@reading-advantage/ui` |
| State Management | Zustand (games), React Query (others) | App-specific; not forced into shared layer |
| Animation | Framer Motion | Used by primary-advantage and games; available in shared UI |

Candidates (not adopted): Vercel UI SDK (https://github.com/vercel-labs/ui, Apache-2.0, beta) — headless behaviors (keyboard navigation, focus, selection, dismissal, popups, drag and drop, with ARIA) as primitives of state + api + slots. All apps stay on Radix/shadcn (PM 2026-11-29). Try its createDrag and selection behaviors first for a custom interactive control that Radix does not cover (drag-and-drop word or sentence ordering, a game menu with keyboard play).

### Advantage Play Kit

Track `advantage_play_kit_20260710` establishes Phaser 4 as the canonical gameplay
runtime for new and rebuilt language games. The shared boundary is split into:

- `@reading-advantage/game-contracts` — browser-safe educational I/O and cartridge schemas.
- `@reading-advantage/advantage-play-kit` — Phaser lifecycle, controls, canonical
  standard-pack resolution/materialization, diagnostics, and React bridge.
- `@reading-advantage/game-cartridges` — reusable game cartridges and version-pinned
  semantic asset-binding manifests.

Reading and Primary consume workspace packages; they do not copy cartridge source or
asset trees. Existing Konva/R3F implementations remain legacy references until their
mechanics are rebuilt.

`packages/advantage-play-kit/assets/standard` is the sole production-art source for
all past and future APK games. The licensed ElvGames collection lives there as a
version-pinned canonical pack; `@reading-advantage/advantage-play-kit` owns its
browser-safe semantic asset-key and binding-manifest contracts and validates the
filesystem taxonomy. Source files are organized by view, intended cell size, and
semantic role. A generated catalog and host-specific build-time selected deployment
copies may accelerate delivery, but they are derived outputs, never source of truth;
only assets required by selected cartridges may be deployed, and the whole
approximately 287 MB pack does not ship by default. Reading and Primary use the same
cartridges, pack version, and binding manifests. Every shipped use retains the
required ElvGames credit record. New external art requires an explicit product
decision, canonical import with attribution, and a pinned successor pack before use.

## Backend & Data

| Technology | Usage |
|-----------|-------|
| Drizzle | Schema, migrations, queries (replaces Prisma in new backend) |
| tRPC | Primary product backend interface — typed procedures consumed by Next.js apps |
| Hono | External HTTP boundaries only — webhooks, health checks, legacy endpoints |
| Zod | Input validation on all tRPC procedures |
| GitHub REST/GraphQL API | Exercise repo management, PR reviews, Issue tracking for codecamp |
| PostgreSQL | Unified database (local Docker for dev, VPS for production). See "Database Connections" below for the pool/direct split. |
| Sessions | Cookie-based DB sessions via `@reading-advantage/auth` (username/password) |
| Firebase Functions | reading-advantage (legacy, being deprecated) |
| AI SDK (`ai ^5.x`, `@ai-sdk/openai ^2.x`, `@ai-sdk/google ^2.x`, `@ai-sdk/google-vertex ^3.x`) | Selected in `ai_sdk_major_migration` track. `Google + OpenAI providers across all apps`, all routed through the internal adapter `@reading-advantage/ai` (no direct `@ai-sdk/*` imports in `apps/**` source — enforced by `packages/ai/src/__tests__/phase-arch-no-direct-sdk.test.ts`). See `measure/tracks/ai_sdk_major_migration/` for the spec, plan, and test strategy. `AIClient` exposes `generateObject` / `generateObjectFromMedia` (multimodal audio/image/video → structured object, single-pass; OpenRouterProvider primary with `qwen/qwen3.8-omni-flash` (2026-10-15, `sales_training_2027_20261015`: OpenRouter audio goes to chat completions as `input_audio` with its real format, built inside the adapter, because the AI SDK Responses format rejects audio and its chat converter cannot send WebM), GoogleProvider secondary, MockProvider canned, OpenAIProvider throws `UnsupportedError`) / `generateImage` / `generateText` / `streamText`. Added in `sales_advantage_mvp_20260622` Phase 0. |
| `@reading-advantage/storage` | S3-compatible storage adapter for GCS S3 interop, R2, MinIO, and AWS S3. Floci is the selected local and CI protocol emulator. |
| `@reading-advantage/integrations-github` | GitHub App REST client (issues, installation tokens, repos) |

## Testing

| Tool | Purpose |
|------|---------|
| Vitest 4.1.8 | Unit tests (science-advantage, www-reading-advantage, codecamp-advantage) |
| Jest 30.x | Unit tests (advantage-games, reading-advantage). Out of scope: `@reading-advantage/scripts` (jest@^29.7.0, legacy scripts package; see `jest30-audit.md` §1). |
| Playwright | E2E tests (all apps) |
| PGlite (`@electric-sql/pglite`) | **Test-only, dev dependency.** In-process PostgreSQL (real Postgres compiled to WASM) used to run model/query tests against genuine SQL semantics — real JOIN fan-out, `LIMIT`/`OFFSET`, `COUNT` — with no server, Docker, or `DATABASE_URL`. Added 2026-06-26 (track `review_findings_followup_20260626`) so the migrated primary-advantage model tests are behavioral, not DB-mock shape assertions. **Never used in production:** lives in `devDependencies` and is imported only from `__tests__/helpers/testDb.ts`; production continues to use the managed Postgres via `@reading-advantage/db` (`postgres-js`). The harness `importOriginal`s `@reading-advantage/db` and overrides only the `db` client with a PGlite-backed drizzle instance. Not bit-identical to the managed PG instance (PG16 WASM), so it complements — does not replace — the `DATABASE_URL`-gated live integration tests. |
| Floci 1.7.0 | Planned local and CI S3 protocol emulator. Compose provides shared local state. CI uses memory mode. Unit tests remain container-independent. Selected by `storage_hardening_20260611`. |

## DevOps

| Tool | Purpose |
|------|---------|
| GitHub Actions | CI/CD pipelines |
| GCP Cloud Run or Cloudflare | Production deployment target for Next.js apps — under evaluation, not yet finalized (see `measure/tracks/connection_pooling_20260522/`) |
| Vercel | Legacy — being removed at cutover to GCP/Cloudflare |
| Firebase | reading-advantage functions deployment (legacy, being deprecated) |

> *2026-05-22: Deployment is moving off Vercel; GCP Cloud Run vs Cloudflare is not yet decided. The connection-pooling and reactive-query-layer tracks both depend on this decision.*

> *2026-11-27 (Daniel, `workbooks_sso_onboarding_20260803`): the image is the product; providers are adapters. Every app ships one provider-neutral container image. Provider build, push, and run steps live under `apps/<app>/deploy/<provider>/`. App source, dependencies, and the Dockerfile name no provider SDK or provider environment variable.*

## Workspace Structure

```
reading-advantage-monorepo/
├── apps/
│   ├── advantage-games/
│   ├── science-advantage/
│   ├── reading-advantage/
│   ├── primary-advantage/
│   ├── www-reading-advantage/
│   └── codecamp-advantage/
├── packages/
│   ├── api/              # tRPC routers (primary product backend)
│   ├── db/               # Drizzle schema, migrations, client
│   ├── domain/           # Business logic (domain functions)
│   ├── auth/             # Roles, permissions, tenant resolution
│   ├── auth-client/      # React hooks for auth (useAuth, useSession)
│   ├── webhooks/         # Hono app for external HTTP (Stripe, Google Classroom, etc.)
│   ├── types/            # Shared API contract types
│   ├── ui/               # Shared Radix/shadcn components
│   ├── utils/            # Shared utilities, hooks
│   ├── config/           # Shared eslint, tsconfig, tailwind configs
│   ├── integrations/     # External service adapters
│   │   └── github/       # GitHub App REST client
│   ├── storage/          # S3-compatible storage adapter
│   └── reading-advantage-scripts/  # Legacy scripts package
├── docker-compose.yml    # Local PostgreSQL and PgBouncer; Floci is planned
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

## Database Connections

> *Settled 2026-05-25 by `measure/tracks/connection_pooling_20260522/`.*

Every app connects to a single PostgreSQL instance through **two** connection
strings with different purposes:

| Env var | Purpose | Connection mode | Used by |
|---|---|---|---|
| `DATABASE_URL` | App queries (request-scoped reads/writes) | Pooled (transaction mode) | `packages/db/src/client.ts` — the shared `db` import |
| `DIRECT_DATABASE_URL` | Migrations, seeds, `LISTEN/NOTIFY` consumers, any session-scoped feature | Direct (session mode) | `packages/db/drizzle.config.ts`, `packages/db/src/seed/codecamp-seed.ts` |

**Why the split.** Transaction-mode pooling (PgBouncer or Cloudflare Hyperdrive)
multiplexes many client connections onto few backend sessions — the right model
for short serverless requests. But it breaks anything that holds a backend
session across queries:
- Named prepared statements (`postgres-js` default — disabled via `prepare: false`)
- `pg_advisory_lock` (used by `drizzle-kit migrate` to serialize concurrent runs)
- Multi-statement DDL transactions (Drizzle migrations)
- `LISTEN/NOTIFY` (the future reactive-query layer)

Those features MUST use `DIRECT_DATABASE_URL`. App query paths MUST use
`DATABASE_URL` so connection counts stay bounded by the pooler.

### Local topology

`docker-compose.yml` will run these local services:

| Service | Port | Notes |
|---|---|---|
| `postgres` (postgres:16-alpine) | `5432` | The actual DB. `DIRECT_DATABASE_URL` points here. |
| `pgbouncer` (bitnami/pgbouncer:1.23.1, transaction mode) | `6432` | Sits in front of `postgres`. `DATABASE_URL` points here. |
| `floci` (Floci 1.7.0 compat image, planned) | `4566` | Local S3 protocol emulator. Application `STORAGE_ENDPOINT` values point here. |

Sizing math: postgres default `max_connections=100`. Pgbouncer `default_pool_size=20`
× 4 distinct (db, user) pairs = 80 worst-case backend conns, leaving ~20 headroom
for `DIRECT_DATABASE_URL` callers + interactive `psql` + healthchecks.
`max_client_conn=200` accommodates many concurrent dev processes.

Restarting `postgres` locally requires `docker compose restart pgbouncer` to flush
stale backend connections. Existing dev volumes from before 2026-05-25 will not
have `codecamp_advantage` or `science_advantage_test` databases — either
`docker compose down -v` for a fresh init or `psql -h localhost -p 5432 -U postgres
-c "CREATE DATABASE codecamp_advantage; CREATE DATABASE science_advantage_test;"`.

### Client tuning (`packages/db/src/connection-options.ts`)

| Setting | Value | Why |
|---|---|---|
| `prepare` | `false` | Transaction-mode pooling reassigns backends between queries; named prepared statements are session-scoped and would error with `prepared statement "s_1" does not exist` |
| `max` | `3` (env-overridable via `DATABASE_POOL_MAX`, positive integer) | Each app process needs only a small client pool — the pooler does the multiplexing. A horizontally-scaled deployment with 50 instances × `max:3` = 150 client conns funneled into 20 backend conns at the pooler |
| `idle_timeout` | `20` | Recycle idle client conns to avoid holding pooler slots |
| `connect_timeout` | `30` | Generous for cold-start Cloud Run instances |

### Production deployment status (as of 2026-05-25)

There is **no PgBouncer in production yet** — `DATABASE_URL` in Cloud Run env is
still the direct VPS Postgres URL. `drizzle.config.ts` and `codecamp-seed.ts`
fall back to `DATABASE_URL` with a `console.warn` when `DIRECT_DATABASE_URL` is
unset, so the production deploy keeps working without any cutover work.

When PgBouncer is deployed to production (separate operational task, out of the
connection-pooling track's scope), the operator must:

1. Create a new `DIRECT_DATABASE_URL` Secret in Secret Manager pointing at the
   underlying Postgres (port 5432 of the VPS).
2. Update the existing `DATABASE_URL` Secret to point at the pooler (port 6432).
3. Add `DIRECT_DATABASE_URL=DIRECT_DATABASE_URL:latest` to the `--set-secrets`
   list in `apps/codecamp-advantage/cloudbuild.yaml` (and any other Cloud Run
   service's deploy config).

The fallback warning shows up in deploy logs until step 1 completes — that is
deliberate.

If the eventual production target is Cloudflare Workers instead of Cloud Run,
substitute Cloudflare **Hyperdrive** for PgBouncer; the client tuning
(`prepare:false`, small `max`) and the `DIRECT_DATABASE_URL` split apply
identically because Hyperdrive is also a transaction-mode pooler.

### Verified concurrency bound

A scripted concurrency check (12 simulated instances × `max:3` clients driving
50 concurrent `pg_sleep(1)` queries through the pooler) confirmed that
`pg_stat_activity` backend connection count stayed bounded by
`default_pool_size=20`, peaking at 8 — versus an estimated 36 unpooled. See the
`connection_pooling_20260522` track's Phase 4 git note for the exact
measurement.

### One compiler (TypeScript 7.0.2 native CLI)

The native CLI is the single default. The root `package.json` declares
`typescript: 7.0.2`, and `pnpm-workspace.yaml` holds `overrides.typescript: 7.0.2`.
The CI type gate is `pnpm turbo run check-types`. The step
`node scripts/ci/typescript-resolution.mjs --mode gate` runs before it and fails on a
second default compiler in a `check-types` workspace.

Six exact TypeScript 5.9.3 copies stay in named tool scopes: `packages/config`
(the host) and the `typescript5` alias owners `packages/architecture-enforcement`,
`apps/marketing`, `apps/reading-advantage`, `apps/advantage-games`, and
`packages/game-cartridges-3d` (a typing-duel scene-test exception, PM G7.1 on 2026-12-10;
drop it when Forge fixes the test).

Rollback: `git revert --no-edit <P9_SWITCH_COMMIT> && <restore overrides.typescript to 5.9.3 and root typescript to ^5.8.3> && corepack pnpm@11.8.0 install && corepack pnpm@11.8.0 install --frozen-lockfile`
