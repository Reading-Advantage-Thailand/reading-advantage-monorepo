# Accounts production runbook

Accounts is the only runtime permitted to connect directly to `company_identity`.
Marketing, Sales, and Codecamp use OIDC and application-local sessions.

## Secret inventory

Runtime service account `accounts-cloud-run@reading-advantage.iam.gserviceaccount.com`
receives accessor only on:

- `COMPANY_AUTH_DATABASE_URL` — non-owner `company_identity_runtime` URL.
- `COMPANY_AUTH_OIDC_SIGNING_PRIVATE_KEY` — RSA private key PEM.
- `COMPANY_AUTH_IDENTIFIER_HASH_KEY` — canonical base64url key, at least 32 bytes.

Cloud Build receives accessor on the direct/runtime database URLs and the exact
bootstrap inputs listed below. Product runtime service accounts receive neither
database bootstrap authority nor owner credentials.

Each Accounts release reads these bootstrap secrets only in the database steps of
the traffic file; they are never attached to the Accounts Cloud Run service:

- `COMPANY_AUTH_BOOTSTRAP_OWNER_USERNAME`
- `COMPANY_AUTH_BOOTSTRAP_OWNER_DISPLAY_NAME`
- `COMPANY_AUTH_BOOTSTRAP_OWNER_PASSWORD`
- `MARKETING_COMPANY_AUTH_OIDC_CLIENT_SECRET`
- `SALES_COMPANY_AUTH_OIDC_CLIENT_SECRET`
- `CODECAMP_COMPANY_AUTH_OIDC_CLIENT_SECRET`, owned centrally at
  `projects/reading-advantage/secrets/CODECAMP_COMPANY_AUTH_OIDC_CLIENT_SECRET`.
- `ACCOUNTING_COMPANY_AUTH_OIDC_CLIENT_SECRET`
- `READING_COMPANY_AUTH_OIDC_CLIENT_SECRET`

The same central Codecamp secret is bound by its runtime manifest even though
Codecamp is not part of today's deployment.

## Bootstrap

`apps/accounts/cloudbuild.yaml` builds the image and deploys a revision with no
traffic. `apps/accounts/cloudbuild-traffic.yaml` then performs the exact
production order:

1. Apply company-identity migrations.
2. Apply deterministic static bootstrap for exactly one organization, six
   applications, and thirteen role definitions.
3. Run the company-identity doctor.
4. Idempotently create/verify the owner, its four application-admin grants,
   and the exact Marketing, Sales, Codecamp, Accounting, and Reading
   confidential clients.
5. Prove the least-privilege runtime database contract, then move traffic.

The bootstrap step must print
`owner=1 owner_app_admin_roles=4 clients=5 audit=immutable`. When another active
company administrator exists, the step gives the owner no role and prints
`owner_app_admin_roles=unchanged`. Client IDs and
HTTPS callbacks are compiled into the reviewed bootstrap contract; arbitrary
JSON cannot add or redirect a client. A changed owner password or client secret
fails closed and requires an explicit audited reset or rotation operation.

## Deploy and verify

```bash
gcloud builds submit --project reading-advantage \
  --config apps/accounts/cloudbuild.yaml .
# Check the tagged revision. Then run apps/accounts/cloudbuild-traffic.yaml.
SERVICE_URL="$(gcloud run services describe accounts --region asia-southeast1 --format='value(status.url)')"
bash apps/accounts/scripts/accounts-smoke.sh "$SERVICE_URL"
```

Create `accounts.reading-advantage.com` domain mapping only after the service URL
passes. Keep previous application authentication paths until Marketing and
Sales callback, role-isolation, suspension, and global-revocation smokes pass.

## Recovery

If no company administrator can sign in, the bootstrap step does not help while
another administrator account is active: it gives the owner no role. Use the
operator command from a controlled operator environment. Verify database
identity with the company-identity doctor and take a database backup first.

```bash
# COMPANY_AUTH_DIRECT_DATABASE_URL holds the direct migration role URL.
pnpm --filter accounts company-admin:set --username <username> --operator <who runs it>
```

The target is an active employee who can sign in. The command writes an audit
row with the operator name. Credential changes use the Accounts reset capability;
bootstrap intentionally refuses silent credential rotation.
