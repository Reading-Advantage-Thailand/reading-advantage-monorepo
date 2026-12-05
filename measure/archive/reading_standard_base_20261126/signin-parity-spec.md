# Withdrawn 2026-12-04

Daniel decided: "No advantage apps support Google. Reading Advantage is supposed to move to the new Auth package which is only user/pass."

The P5.0 Google sign-in design below is withdrawn. The existing username or email and password flow remains.

---

# Sign-in parity with the legacy app (P5.0)

Track: `reading_standard_base_20261126`.

'Reading cutover: sign-in parity with the legacy app (PM, 2026-12-02)'

The PM decided option A: add Google sign-in to the monorepo app. Legacy
facts come from a read-only GitHub read of
`Reading-Advantage-Thailand/reading-advantage` main (`web/lib/auth.ts`,
`web/lib/password-utils.ts`, `web/app/api/auth/[...nextauth]/route.ts`).
No clone entered the monorepo; no file changed there.

Legacy facts:

- NextAuth with `CredentialsProvider` (identifier is email plus password)
  and `GoogleProvider` with `allowDangerousEmailAccountLinking: true`. A
  Google account links to an existing user by email.
- `PasswordUtils.isHashed` checks the `$2` prefix. A `$2` password verifies
  through bcrypt (`bcrypt.hash` cost 12). Any other stored password compares
  as plain text. Some legacy passwords are plain text.
- The `signIn` callback returns true for `google` and for `credentials`
  alike. First-time Google sign-in auto-creates the user through the
  PrismaAdapter. The route file is the stock NextAuth handler, so the
  callback path is the NextAuth default.
- Sessions use the `jwt` strategy; the monorepo instead uses
  PostgreSQL-backed sessions (`packages/auth/src/session.ts`).

## 1. Google sign-in on the monorepo Reading app

Scope: sign-in works for a user whose Google account is linked (migrated
`accounts` rows with `provider_id` `google` and the provider account id in
the migration audit) or whose verified Google email matches `users.email`
(the legacy linking rule).

- Callback at the same path and domain as legacy:
  `https://app.reading-advantage.com/api/auth/callback/google`. Same OAuth
  client: env `AUTH_GOOGLE_ID` plus the Google secret (secret name
  `ra-web-auth-google-secret`). The OAuth client needs no console change
  (the legacy app already signs in through it, so the URI is registered).
- The monorepo implements the flow through the auth adapter
  (`packages/auth`). No NextAuth dependency exists in the repo and none is
  added. Provider code sits behind the adapter per `AGENTS.md`: the app
  calls adapter functions, never provider SDKs directly.
- Sessions stay PostgreSQL-backed with HttpOnly cookies. The flow keeps
  CSRF `state` and uses PKCE (S256). Login creates audit events (login,
  and account linking when an email match links).

## Email-match linking: takeover risk

The legacy app links a Google account to an existing user whose email
matches the Google verified email. The legacy NextAuth configuration
sets `allowDangerousEmailAccountLinking: true`. The monorepo keeps that
rule for sign-in parity.

The risk is a takeover. Google's `email_verified` proves that the Google
account controls the address at Google. It does not prove continued
authority over every external address. It does not prove ownership of
the local user. The flow can bind an existing privileged or school-scoped
account to a Google account that holds the same email address.

The policy kept for parity (PM 2026-12-02) applies only to an eligible
match. The match must be unique on a case-insensitive email comparison.
The Google profile must carry `email_verified` true. An ambiguous match
is refused before any link or a session is created. Every link writes an
`auth:account_linked` audit event.

Residual risk accepted for parity: PM decision 2026-12-02 (sign-in parity
requirement).

A subject-bound linked account signs in only with `email_verified` true.
The subject binding alone does not open the session. A link created by the
email-match rule carries the same rule on every later sign-in.

## 2. Email and password sign-in

The sign-in form accepts an email as well as a username, matching the
legacy identifier (email). Lookup tries the username rule first, then the
email match.

## 3. Passwords

- The transform hashes every plain-text legacy password into the monorepo
  format: Argon2id through `hashPassword` in `packages/auth/src/password.ts`
  (`$argon2id$`, OWASP parameters in `ARGON2ID_OPTS`).
- A legacy bcrypt hash (`$2` prefix) is kept as is. `verifyPassword`
  verifies both Argon2id and bcrypt, and `rehashOnLogin` rehashes to
  Argon2id on the first successful sign-in.
- No password enters any log or report, including rehearsal transcripts.

## 4. New sign-ups through Google

Same behaviour as the legacy `signIn` callback: a first-time Google
sign-in with a verified email creates the user and signs the user in. The
new row follows the map rules (`users.username` derivation, default role,
school from the email domain only when a match exists, else null under
decision D9).

## Red test list (each fails before the Green change)

- Google callback rejects a bad or missing `state` (CSRF).
- A linked Google account signs in (migrated `accounts` row).
- A verified Google email matching `users.email` links and signs in.
- An unverified Google email is refused.
- A subject-bound linked account with an unverified Google email is refused.
- An ambiguous email match is refused. No link and no session are created.
- A new Google user is created with the map defaults.
- Sign-in accepts an email and accepts a username.
- A migrated plain-text password verifies after the transform hash.
- A kept bcrypt hash verifies, then rehashes to Argon2id on sign-in.
- An Argon2id password verifies.
- No test log or report holds a password.
- Login and account-linking audit events exist.

## Rehearsal additions (P5.5)

- A Google sign-in on the tag URL with a test account.
- Email plus password sign-in for a migrated hashed user and a migrated
  plain-text user. Synthetic users live only in the rehearsal DB, never
  real accounts.

## Env names

`AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` (from
`ra-web-auth-google-secret`) join the needed list in
`cutover-auth-env.md`. No `NEXTAUTH_*` name is needed.

Open points with defaults: the exact new-user school match rule (default:
no school, decision D9 reserved row only when sign-in requires one). The
account-linking audit event shape is decided: every link writes an
`auth:account_linked` audit event. P5.2 ownership of the auth transform
tests moves to this task; the mechanical P5.2 tests stay where they are.
