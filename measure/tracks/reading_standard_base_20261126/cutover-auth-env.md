# Cutover auth and env check (read-only, 2026-12-02)

Track: `reading_standard_base_20261126`. No agent ran `gcloud`, `psql`, a
migration, or a deploy. Names only, never values.

## (a) Google sign-in on the monorepo Reading app

Finding: Google sign-in does not exist in the monorepo Reading app. Sign-in
is username and password against PostgreSQL sessions.

- The sign-in page (`app/[locale]/(auth)/auth/signin/page.tsx`) renders a
  username and password form (`UserSignInForm`). No Google button exists.
- The login route is `POST /api/auth/login` with JSON
  `{"username":...,"password":...}`. Sessions come from
  `@reading-advantage/auth` (`getSession`, `validateSession` in
  `packages/auth/src/session.ts`), not from NextAuth.
- No app source reads `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`,
  `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_URL`, or
  `NEXTAUTH_SECRET`. Those names occur only in the legacy
  `apps/reading-advantage/cloudbuild.yaml`. No route serves
  `/api/auth/callback/google`.
- The only Google OAuth flow in the monorepo app is Classroom linking:
  `GET /api/v1/classroom/oauth2/link` builds the consent URL and
  `GET /api/v1/classroom/oauth2/callback` exchanges the code
  (`app/api/v1/classroom/oauth2/callback/route.ts`). Both use
  `CLASSROOM_CLIENT_ID`, `CLASSROOM_CLIENT_SECRET`, and
  `CLASSROOM_REDIRECT_URI` (`utils/classroom.ts`).

Answer: the live Google OAuth client needs no new authorized redirect URI
for sign-in, because the monorepo build has no Google sign-in callback. The
legacy NextAuth redirect URI (`/api/auth/callback/google`) stays unused.
Google users sign in with username and password after the cutover, which
matches the P5 rule that sessions do not carry. The Classroom OAuth consent
screen must list exactly the `CLASSROOM_REDIRECT_URI` value as an authorized
redirect URI, or the link flow fails. A future Google sign-in is new work and
needs its own callback URI in the Google Cloud console.

## (b) Env and secret names: live service versus monorepo build

`Live has it` comes from the `--set-env-vars` line and the build-arg list of
`apps/reading-advantage/cloudbuild.yaml` (legacy deploy). `Monorepo needs it`
comes from `lib/env.ts`, `utils/classroom.ts`, `packages/db/src/client.ts`,
and `review-deploy.md` line 36. Names only, never values.

| Name | Live has it | Monorepo needs it | Source |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | yes, required in production | cloudbuild.yaml:94; db `client.ts` |
| `NEXT_PUBLIC_BASE_URL` | yes | yes | cloudbuild.yaml:94; `lib/env.ts` |
| `NEXT_PUBLIC_BASE_PATH` | no | yes | `lib/env.ts` |
| `ACCESS_KEY` | yes | yes | cloudbuild.yaml:94; `lib/env.ts` |
| `DISCORD_WEBHOOK_URL` | yes | yes | cloudbuild.yaml:94; `lib/env.ts` |
| `GOOGLE_TEXT_TO_SPEECH_API_KEY` | yes | yes | cloudbuild.yaml:94; `lib/env.ts` |
| `CLASSROOM_CLIENT_ID` | yes | yes | cloudbuild.yaml:94; `utils/classroom.ts` |
| `CLASSROOM_CLIENT_SECRET` | yes | yes | cloudbuild.yaml:94; `utils/classroom.ts` |
| `CLASSROOM_REDIRECT_URI` | yes | yes | cloudbuild.yaml:94; `utils/classroom.ts` |
| `OPENAI_API_KEY` | yes | yes, in app code paths | cloudbuild.yaml:94; review-deploy.md:36 |
| `FIREBASE_PROJECT_ID` | yes | yes, in app code paths | cloudbuild.yaml:94; review-deploy.md:36 |
| `VERTEX_CLIENT_EMAIL` | yes | yes, in app code paths | cloudbuild.yaml:94; review-deploy.md:36 |
| `VERTEX_PRIVATE_KEY` | yes | yes, in app code paths | cloudbuild.yaml:94; review-deploy.md:36 |
| `SERVICE_ACCOUNT_KEY` | yes, build arg | yes, in app code paths | cloudbuild.yaml:28; review-deploy.md:36 |
| `GOOGLE_GENERATIVE_AI_API_KEY` | yes | yes, in app code paths | cloudbuild.yaml:12; review-deploy.md:36 |
| `NODE_ENV` | yes | yes | cloudbuild.yaml:94; `lib/env.ts` |
| `RESEND_API_KEY` | no | yes | `lib/env.ts` |
| `RESEND_FROM` | no | yes | `lib/env.ts` |
| `GOOGLE_CLOUD_PROJECT_ID` | no | yes | `lib/env.ts` |
| `GOOGLE_PROJECT_ID` | no | yes | `lib/env.ts` |
| `GOOGLE_APPLICATION_CREDENTIALS` | no | yes | `lib/env.ts` |
| `DATABASE_POOL_MAX` | no | yes, optional | db `client.ts` |
| `NEXTAUTH_URL` | yes | no | cloudbuild.yaml:94 only |
| `NEXTAUTH_SECRET` | yes | no | cloudbuild.yaml:94 only |
| `AUTH_GOOGLE_ID` | yes | yes | cloudbuild.yaml:94; signin-parity-spec.md |
| `AUTH_GOOGLE_SECRET` (from `ra-web-auth-google-secret`) | yes | yes | cloudbuild.yaml:94; signin-parity-spec.md |
| `FIREBASE_CLIENT_EMAIL` | yes | no direct read found | cloudbuild.yaml:94 only |
| `FIREBASE_PRIVATE_KEY` | yes | no direct read found | cloudbuild.yaml:94 only |
| `NEXT_PUBLIC_FIREBASE_*` | yes, build args | no direct read found | cloudbuild.yaml:40-52 only |
| `NEXT_PUBLIC_URL` | yes, build arg | no direct read found | cloudbuild.yaml:18 only |
| `NEXTAUTH_PUBLIC_URL` | yes, build arg | no direct read found | cloudbuild.yaml:20 only |

Notes: the monorepo Dockerfile bakes no secret into the image; the review
deploy passes `DATABASE_URL` and `NEXT_PUBLIC_BASE_URL` as runtime secrets
(review-deploy.md section 5). `DIRECT_DATABASE_URL` serves migrate and seed
jobs only. `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_API_URL` have reads in app
code; confirm their values before the P5.6 plan. The production build and
deploy plan in P5.6 must create the missing Secret Manager entries
(`RESEND_*`, `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID`,
`GOOGLE_APPLICATION_CREDENTIALS`) and must not create `NEXTAUTH_SECRET`,
`AUTH_GOOGLE_*`, or a fabricated `AUTH_SECRET`.
