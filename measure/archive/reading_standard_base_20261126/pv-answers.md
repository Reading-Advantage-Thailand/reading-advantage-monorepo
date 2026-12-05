> Night record copy. Every secret value, key, password, token, private key, connection string with credentials, and personal email was removed before committing; names, counts, flags, and public URLs stay.

# Reading cutover: PM answers PV-1 to PV-8, G1, and the night decisions (2026-12-03 16:50 ICT)

All PV commands ran read-only. No secret value is in this file.

## PV answers
- PV-1 image repository: `asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web` (project reading-advantage, repo `web`). Build project = reading-advantage.
- PV-2 live service `reading-advantage-web`: service account `1090865515742-compute@developer.gserviceaccount.com` (roles cloudsql.client, editor); ingress all, public; 1 CPU, 1Gi; concurrency 80; timeout 3600 s; startup CPU boost on; no min/max scale annotation (min 0, default max); Cloud SQL `reading-advantage:asia-southeast1:cloud-sql`; no VPC; traffic rule `latestRevision: true, 100 %` -> pin traffic to the live revision before the no-traffic deploy (plan step 1).
- PV-2 env names: plain NODE_ENV, NEXTAUTH_URL, NEXT_PUBLIC_BASE_URL, AUTH_GOOGLE_ID, FIREBASE_PROJECT_ID, VERTEX_CLIENT_EMAIL, FIREBASE_CLIENT_EMAIL, CLASSROOM_CLIENT_ID, CLASSROOM_REDIRECT_URI. Secrets: DATABASE_URL<-ra-web-database-url, NEXTAUTH_SECRET<-ra-web-nextauth-secret, AUTH_GOOGLE_SECRET<-ra-web-auth-google-secret, VERTEX_PRIVATE_KEY<-ra-web-vertex-private-key, OPENAI_API_KEY<-ra-web-openai-api-key, ACCESS_KEY<-ra-web-access-key, DISCORD_WEBHOOK_URL<-ra-web-discord-webhook-url, GOOGLE_TEXT_TO_SPEECH_API_KEY<-ra-web-google-text-to-speech-api-key, FIREBASE_PRIVATE_KEY<-ra-web-firebase-private-key, CLASSROOM_CLIENT_SECRET<-ra-web-classroom-client-secret, SERVICE_ACCOUNT_KEY<-ra-web-service-account-key.
- PV-3: tier db-g1-small, no database flags -> max_connections is the tier default (50), shared by every app on the instance.
- PV-4: runtime and owner login of the live app = `reading-advantage-production`. Databases present: reading_advantage, reading_advantage_cutover_rehearsal, reading_advantage_legacy_rehearsal (no reading_advantage_v2 yet).
- PV-5: `app.reading-advantage.com` -> Cloud Run domain mapping to reading-advantage-web. No load balancer, no forwarding rules. The public host is app.reading-advantage.com, NOT reading-advantage.com.
- PV-6/G1: created `ra-web-database-url-v2` (version 1): same login and socket as the live secret, database `reading_advantage_v2`. The service account has secretAccessor on it.
- PV-7: every ra-web-* secret above exists; the service account reads ra-web-database-url (checked). `GOOGLE_GENERATIVE_AI_API_KEY` is not set on the live service.
- PV-8 plain values: NEXTAUTH_URL = NEXT_PUBLIC_BASE_URL = https://app.reading-advantage.com; CLASSROOM_REDIRECT_URI = https://app.reading-advantage.com/api/v1/classroom/oauth2/callback; FIREBASE_PROJECT_ID = reading-advantage. Google OAuth callback used live = https://app.reading-advantage.com/api/auth/callback/google (the legacy app signs in through it, so it is registered).

## PM decisions
1. Release source: `reading/standard-base` at the HEAD that passes P5 phase acceptance (P5.1-P5.7). APP_SHA = that HEAD. No master merge in the cutover. Final acceptance and closeout after P5.8.
2. Freeze: short night write gap, then the final export (session default accepted).
3. Export bucket: gs://backupsqldatabase/reading-cutover/ (accepted).
4. Smoke account: PM creates a dedicated smoke user on v2 after the restore; disabled after P5.8 (accepted). The session supplies the exact SQL or script.
5. Connection budget: new revision min 0, max 4 instances, DATABASE_POOL_MAX=3 (12 connections at most). Same CPU, memory, concurrency, timeout, startup boost as live.
6. TRUST_PROXY_COUNT: domain mapping only; Google's front end appends the real client IP as the rightmost X-Forwarded-For entry. Set the value that takes the rightmost entry. Prove it on the tag URL: a request with a forged X-Forwarded-For must log the real IP.
7. Env set: carry every live env name. NEXTAUTH_URL, NEXT_PUBLIC_BASE_URL, NEXT_PUBLIC_APP_URL = https://app.reading-advantage.com. Live has no GOOGLE_GENERATIVE_AI_API_KEY, so the app must start and serve without it.
8. Traffic move (G5) and rollback (G7): the PM runs both. Daniel gets the time in advance; he does not need to act.
9. Public statements (G6): none. No announcement of the cutover.
10. Rehearsal grant: revoked after the cutover. Rehearsal databases stay (removal is a deletion, Daniel's gate, later).
11. Night: Friday 2026-12-04, write gap starts 23:00 ICT. The PM builds the image (cloudbuild-web.yaml) on APP_SHA before that.
