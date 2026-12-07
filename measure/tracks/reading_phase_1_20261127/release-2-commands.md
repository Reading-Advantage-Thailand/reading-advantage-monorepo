# Reading release 2 commands (PM runs) — demo refresh fix

Release 2 carries the demo refresh fix on the pushed master head (PM 2026-12-07 09:35).
The PM runs every command below. No agent runs `gcloud`, a deploy, or a traffic
move. No secret value goes into this file. Placeholders such as `<ADMIN_PASSWORD>`
are typed by the PM at the prompt or come from Secret Manager. The PM never
pastes a value into a file or a chat log.

Production facts: service `reading-advantage-web`, project `reading-advantage`,
region `asia-southeast1`, image repo
`asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web`.
Live revision `reading-advantage-web-00815-hiy` holds 100 % traffic; it is the
rollback target for release 2. Source for steps B, C, E, F: night-commands.md
steps 8 to 11 (env and secret lists as they stand after the night: the Firebase
key already dropped, no `AUTH_GOOGLE_*` name). Observed codes: night-record.md
step 9 (all 200) and step 10 (public sign-in 200, 0 5xx in the first minutes).

## PM shell setup (one terminal, run first)

```bash
export PROJECT=reading-advantage REGION=asia-southeast1
export SERVICE=reading-advantage-web LEGACY_REV=reading-advantage-web-00815-hiy
export APP_SHA=3a13f6c1830230abe8fe7a56c95a4cc1ed722cfd
export REPO=asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web
export TAG=mono-3a13f6c
export SERVICE_ACCOUNT=1090865515742-compute@developer.gserviceaccount.com
```

`APP_SHA` is the pushed master head. If the PM pushes a later head, the PM
replaces `APP_SHA` and `TAG` (tag is `mono-` plus the first 7 chars of the SHA).
Expected output: no output. Stop if any name above is unknown.

## A. Build from the pushed head (PM)

Archive the exact pushed head and submit it. No agent runs this.

```bash
git archive --format=tar.gz -o /tmp/reading-app-sha.tar.gz $APP_SHA
gcloud builds submit /tmp/reading-app-sha.tar.gz --config=apps/reading-advantage/cloudbuild-web.yaml --substitutions=_AR_REPO=web,_APP_SHA=$APP_SHA --project=reading-advantage --region=asia-southeast1
```

Expected output: a successful build naming the `APP_SHA` image. Stop on any
build error.

Read the digest (read-only). The PM sends the digest back; it becomes
`<DIGEST>` in step B.

```bash
gcloud artifacts docker images describe $REPO:$APP_SHA --project=reading-advantage --format='value(image_summary.digest)'
```

Expected output: one `sha256:...` line. Stop on any other output.

## B. Pin traffic, deploy no-traffic by digest, prove the revision (PM, gate)

Pin 100 % to the live revision first (it already holds 100 %; the pin locks it):

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00815-hiy=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: a pin on `reading-advantage-web-00815-hiy` at 100 % with no
latest-revision routing. Stop on any other split.

List the build triggers in both regions; an armed trigger that would rebuild
the live image without a note stops the release here and again before step E:

```bash
gcloud builds triggers list --project=reading-advantage --region=asia-southeast1
gcloud builds triggers list --project=reading-advantage --region=global
```

Expected output: no armed trigger that rebuilds the live revision. Stop and
note any such trigger.

Deploy the release 2 image by digest with no traffic (PM decides: the two live
plain values `CLASSROOM_CLIENT_ID` and `VERTEX_CLIENT_EMAIL`; default for each
is the live plain value copied from the live service describe):

```bash
gcloud run deploy reading-advantage-web \
  --project=reading-advantage --region=asia-southeast1 \
  --image=$REPO@<DIGEST> \
  --no-traffic --tag=mono-3a13f6c \
  --service-account=1090865515742-compute@developer.gserviceaccount.com \
  --add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql \
  --min-instances=0 --max-instances=4 \
  --cpu=1 --memory=1Gi --concurrency=80 --timeout=3600s --cpu-boost \
  --port=8080 --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com,NEXT_PUBLIC_APP_URL=https://app.reading-advantage.com,CLASSROOM_CLIENT_ID=<live-plain-value>,CLASSROOM_REDIRECT_URI=https://app.reading-advantage.com/api/v1/classroom/oauth2/callback,VERTEX_CLIENT_EMAIL=<live-plain-value>,FIREBASE_PROJECT_ID=reading-advantage,NEXTAUTH_URL=https://app.reading-advantage.com,TRUST_PROXY_COUNT=1,CLIENT_IP_FROM=xff-rightmost,DATABASE_POOL_MAX=3" \
  --set-secrets="DATABASE_URL=ra-web-database-url-v2:latest,ACCESS_KEY=ra-web-access-key:latest,DISCORD_WEBHOOK_URL=ra-web-discord-webhook-url:latest,GOOGLE_TEXT_TO_SPEECH_API_KEY=ra-web-google-text-to-speech-api-key:latest,CLASSROOM_CLIENT_SECRET=ra-web-classroom-client-secret:latest,OPENAI_API_KEY=ra-web-openai-api-key:latest,VERTEX_PRIVATE_KEY=ra-web-vertex-private-key:latest,SERVICE_ACCOUNT_KEY=ra-web-service-account-key:latest,NEXTAUTH_SECRET=ra-web-nextauth-secret:latest"
```

Expected output: a new revision with tag `mono-3a13f6c` at 0 % traffic; the
live revision keeps 100 %. The lists replace the whole set, so they name every
section 4 name and no `AUTH_GOOGLE_*` name. Stop on any deploy error.

Prove the revision (names only, never values):

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format="yaml(status.traffic)"
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].image)'
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].env.name)'
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].env.name)' | grep -c 'AUTH_GOOGLE_\|FIREBASE_PRIVATE_KEY' || echo "absent=0"
```

Expected output: a traffic entry with tag `mono-3a13f6c` at 0 % and its URL
(record it as `TAG_URL`); the image equals the digest from step A; the env name
set equals the section 4 list exactly; the grep count is 0. `<NEW_REVISION>`
comes from the deploy output (`status.latestCreatedRevisionName`). Stop on any
mismatch.

## C. Tag-URL checks (PM)

The service allows unauthenticated requests, so no identity token header is
needed; the app signs users in itself. Keep every call on the tag revision.
Observed codes come from night-record.md step 9. Passwords are typed by the PM
from Secret Manager, never into a file.

```bash
export TAG_URL=<tag-url-from-step-B>
curl -s -o /dev/null -w '%{http_code}\n' "$TAG_URL/en/auth/signin"
curl -s "$TAG_URL/en/auth/signin" | grep -c "Sign in"
```

Expected output: `200`, then a count of at least 1. Stop on any other status
and keep traffic unchanged.

```bash
read -s -p "Demo password: " DEMO_PASSWORD; echo
read -s -p "Admin password: " ADMIN_PASSWORD; echo
curl -s -c cookies-demo.txt -D headers-demo.txt -o login-demo.json -w '%{http_code}\n' -X POST "$TAG_URL/api/auth/login" -H 'Content-Type: application/json' -d "{\"username\":\"demo\",\"password\":\"$DEMO_PASSWORD\"}"
grep -ci '^set-cookie:' headers-demo.txt
curl -s -c cookies-admin.txt -o /dev/null -w '%{http_code}\n' -X POST "$TAG_URL/api/auth/login" -H 'Content-Type: application/json' -d "{\"username\":\"admin\",\"password\":\"$ADMIN_PASSWORD\"}"
```

Expected output: `200`, at least 1 cookie, `200`. A wrong password gives 401.
`<DEMO_PASSWORD>` and `<ADMIN_PASSWORD>` are typed at the prompt only. Stop on
any other status. The login body is `{success:true,user:{id,...}}`; the demo id
below comes from it (the game body carries no user id).

```bash
export DEMO_ID=$(python3 -c "import json;print(json.load(open('login-demo.json'))['user']['id'])")
```

Pick one article, one MCQ, and one short-answer question from the live bodies
(no database login needed). Body shapes: the articles list is
`{results:[...]}`, the MCQ list is `{results:[...]}`, the short-answer body is
`{result:{id,...}}`:

```bash
curl -s -b cookies-demo.txt "$TAG_URL/api/v1/articles" -o articles.json -w '%{http_code}\n'
export ARTICLE_ID=$(python3 -c "import json;print(json.load(open('articles.json'))['results'][0]['id'])")
curl -s -b cookies-demo.txt "$TAG_URL/api/v1/articles/$ARTICLE_ID" -o article.json -w '%{http_code}\n'
curl -s -b cookies-demo.txt "$TAG_URL/api/v1/articles/$ARTICLE_ID/questions/mcq" -o mcq.json -w '%{http_code}\n'
export MCQ_ID=$(python3 -c "import json;print(json.load(open('mcq.json'))['results'][0]['id'])")
export SAQ_ARTICLE_ID=$(python3 -c "import json;print(json.load(open('articles.json'))['results'][1]['id'])")
curl -s -b cookies-demo.txt "$TAG_URL/api/v1/articles/$SAQ_ARTICLE_ID/questions/sa" -o saq.json -w '%{http_code}\n'
export SAQ_ID=$(python3 -c "import json;print(json.load(open('saq.json'))['result']['id'])")
```

Expected output: `200` on every call with non-empty bodies. Stop on any
non-200 or an empty body.

```bash
curl -s -b cookies-demo.txt -o answer.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/$ARTICLE_ID/questions/mcq/$MCQ_ID" -H 'Content-Type: application/json' -d '{"selectedAnswer":"<one-option-from-mcq.json>","timeRecorded":5000}'
```

Expected output: `200` for a right or a wrong option. The PM copies one option
string from `mcq.json` into `<one-option-from-mcq.json>`. Stop on any other
status.

```bash
GAME_KEY=$(python3 -c "import uuid;print(uuid.uuid4())")
TS_MS=$(($(date +%s) * 1000))
curl -s -b cookies-demo.txt -o game.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/apk/complete" -H 'Content-Type: application/json' -d "{\"gameType\":\"dragon-flight\",\"difficulty\":\"medium\",\"score\":100,\"accuracy\":0.8,\"correctAnswers\":8,\"totalAttempts\":10,\"duration\":60000,\"victory\":true,\"idempotencyKey\":\"$GAME_KEY\",\"clientTimestamp\":$TS_MS}"
```

Expected output: `200` with a completion result. The demo account is a
student, so the student-only route accepts it; an admin account gets 403 here.
Stop on any other status.

```bash
curl -s -b cookies-demo.txt -o xplogs.json -w '%{http_code}\n' "$TAG_URL/api/v1/users/$DEMO_ID/xp-logs"
```

Expected output: `200` with the ledger rows from the game completion. Stop on
any other status.

```bash
curl -s -b cookies-demo.txt -o rating.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/$SAQ_ARTICLE_ID/questions/sa/$SAQ_ID/rate" -H 'Content-Type: application/json' -d '{"rating":5}'
```

Expected output: `200`. A rating outside 1 to 5 gives 400 with no write (P5.6d
clamp). Stop on any other status for a 1-to-5 rating.

## D. Demo refresh once on the tag URL (PM)

Run the refresh exactly once. The route is `POST /api/v1/demo/refresh`. It
expects the header `Access-Key` (auth-controller.ts `restrictAccessKey`),
carried by env `ACCESS_KEY` from secret `ra-web-access-key`. `<ACCESS_KEY>` is
typed by the PM from Secret Manager, never into a file.

```bash
read -s -p "Access key: " ACCESS_KEY; echo
curl -s -o refresh.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/demo/refresh" -H "Access-Key: $ACCESS_KEY"
cat refresh.json
```

Expected output: `200` and a JSON body `{reset:true,userId,deleted{...}}`.
Stop on any other status.

The refresh keeps the demo password untouched, so a demo login must still work
right after. The demo user's activity must read empty.

```bash
curl -s -c cookies-demo2.txt -o /dev/null -w '%{http_code}\n' -X POST "$TAG_URL/api/auth/login" -H 'Content-Type: application/json' -d "{\"username\":\"demo\",\"password\":\"$DEMO_PASSWORD\"}"
DEMO_ID2=$(python3 -c "import json;d=json.load(open('refresh.json'));print(d['userId'])")
curl -s -b cookies-demo2.txt -o xplogs2.json -w '%{http_code}\n' "$TAG_URL/api/v1/users/$DEMO_ID2/xp-logs"
python3 -c "import json;print(json.load(open('xplogs2.json')))"
```

Expected output: `200`, then `200` with an empty ledger. Stop if the login
fails or any row remains.

## E. Traffic move and checks (PM, gate)

Repeat the trigger lists from step B first; an armed legacy trigger without a
note stops the move.

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=<NEW_REVISION>=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
curl -s -o /dev/null -w '%{http_code}\n' https://app.reading-advantage.com/en/auth/signin
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://app.reading-advantage.com/api/auth/login -H 'Content-Type: application/json' -d "{\"username\":\"demo\",\"password\":\"$DEMO_PASSWORD\"}"
```

Expected output: 100 % on the new revision, then `200` on the public sign-in
page and `200` on the public demo login. Stop on any other split and keep the
rollback command ready through the watch window.

Count 5xx on the new revision in the first minutes (names only):

```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="reading-advantage-web" AND severity>=ERROR' --project=reading-advantage --freshness=10m --format='value(timestamp)' | wc -l
```

Expected output: `0`. Stop on any error count and roll back.

## F. Rollback (PM)

Return traffic to the untouched live revision:

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00815-hiy=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: 100 % on `reading-advantage-web-00815-hiy` in two consecutive
reads. Stop and roll back on a failed smoke, an elevated 5xx rate, an
unexpected traffic split, or a severed database attachment. The legacy database
remains the archive and is never deleted.

## G. Resume the scheduler job (PM)

After a 200 from the refresh in step D, the PM resumes the paused scheduler
job (PM decides: the job location; default is the region of the service):

```bash
gcloud scheduler jobs resume Refresh-Demo-Acc --project=reading-advantage --location=<job-location>
gcloud scheduler jobs describe Refresh-Demo-Acc --project=reading-advantage --location=<job-location> --format='value(state)'
```

Expected output: `ENABLED`. The PM watches the next scheduled run and
confirms it answers 200. Stop if the state differs.

## Run record 2026-12-07 (PM 11:12)

Release 2 is live. Build 3ed4089b, digest
sha256:8d7184b53946d4f6241d9f9a509dd3108350f3c470c4caba04f66c22ede2b6a2, of
commit 3a13f6c18. Revision reading-advantage-web-00817-zup, tag mono-3a13f6c,
100 % traffic since 11:06 ICT.

Tag-URL checks all 200: sign-in, demo login, admin login, articles, article,
mcq, saq, answer, game (xp 9), xp-logs, rating. Demo refresh: 200, reset true,
demo login 200 after, xp-logs 0 rows. Public sign-in 200 x3, public demo login
200, 0 errors and 0 5xx in the first 5 minutes. Scheduler job Refresh-Demo-Acc
ENABLED (02:00 daily). Rollback target reading-advantage-web-00815-hiy stays.
