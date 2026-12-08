# Reading release 4 commands (PM runs) — served Vertex models in the global location

Release 4 carries the served Vertex models in the global location.
PR #15 merged the change as merge commit
84532adfa6554eeb247d406ef1bd8f51f9d15480 on 2026-12-08.
Release 3 build 24ca8b44 from b04bb9ad7 stays at 0 % as revision
`reading-advantage-web-00819-tih` with tag `mono-b04bb9a`. It proved keyless
auth and the IAM grants. The Vertex translate and wordlist calls failed there
with Vertex 404 for retired model names. Release 4 keeps the same release-3
env and secret lists.
The PM runs every command below. No agent runs `gcloud`, a deploy, or a traffic
move. No secret value goes into this file. Placeholders such as
`<ADMIN_PASSWORD>` are typed by the PM at the prompt or come from Secret
Manager. The PM never pastes a value into a file or a chat log.

Production facts: service `reading-advantage-web`, project `reading-advantage`,
region `asia-southeast1`, image repo
`asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web`.
Live revision `reading-advantage-web-00817-zup` holds 100 % traffic; it is the
rollback target for release 4. Its image digest
`sha256:8d7184b53946d4f6241d9f9a509dd3108350f3c470c4caba04f66c22ede2b6a2`
stays the fallback record for that revision. The PM granted the runtime
service account `roles/aiplatform.user` on the project and
`roles/storage.objectAdmin` on `gs://artifacts.reading-advantage.appspot.com`
on 2026-12-08 04:40 ICT. Revision `reading-advantage-web-00819-tih` (tag
`mono-b04bb9a`) sits at 0 %. The PM may remove its tag after release 4 with
`gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --remove-tags=mono-b04bb9a`.
This removal is optional. The PM decides.

Code facts: the Reading app builds its Vertex client in
`apps/reading-advantage/utils/google.ts`. That file passes explicit
credentials only when `VERTEX_CLIENT_EMAIL` and `VERTEX_PRIVATE_KEY` both
hold a value (lines 8-9 and 27-36). With no key pair it passes no
credentials object, so the client uses Application Default Credentials. The
same file sets the project from `FIREBASE_PROJECT_ID` (line 25) and sets the
location to `global` (line 26). It uses `googleModel` `gemini-3.5-flash`
(line 40), `googleModelAudio` `gemini-3.5-flash-lite` (line 39),
`googleFlashThinking` `gemini-3.5-flash` (line 41) and `googleProPrewiew`
`gemini-3.5-flash` (line 43). The PM's real calls on 2026-12-08 16:05 showed
`us-central1` serves only `gemini-2.5-flash`. They showed `global` serves
`gemini-2.5-flash`, `gemini-3.5-flash` and `gemini-3.5-flash-lite`. The
installed SDK builds the host `aiplatform.googleapis.com` with no region
prefix and a v1beta1 path for the global location (Review A,
`measure/runs/vertex_models_20261208/review-a-cf84b08.json`). The release 2
env list already carries `FIREBASE_PROJECT_ID=reading-advantage`, so no
project variable is missing. The storage client in
`apps/reading-advantage/utils/storage.ts` sets `projectId` to
`reading-advantage` in code (line 8) and needs no env name. The names
`GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID` and
`GOOGLE_APPLICATION_CREDENTIALS` in `apps/reading-advantage/lib/env.ts`
(lines 53-55) are optional. No variable is added for release 4. The deploy
lists below remove only `VERTEX_CLIENT_EMAIL` from the env list and
`VERTEX_PRIVATE_KEY` and `SERVICE_ACCOUNT_KEY` from the secret list.

Known limit: `apps/reading-advantage/server/utils/generators/image-generator.ts`
still uses the retired `imagen-4.0-generate-001` (line 42 of
`utils/google.ts`). Article and story generation still fail on the image step
in release 4. Release 4 does not prove or claim article or story generation.
Card `vertex_images_20261208` owns the image repair. Do not call this limit a
defect of release 4.

## PM shell setup (one terminal, run first)

```bash
export PROJECT=reading-advantage REGION=asia-southeast1
export SERVICE=reading-advantage-web LEGACY_REV=reading-advantage-web-00817-zup
export APP_SHA=84532adfa6554eeb247d406ef1bd8f51f9d15480
export REPO=asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web
export TAG=mono-84532ad
export SERVICE_ACCOUNT=1090865515742-compute@developer.gserviceaccount.com
```

`APP_SHA` is the release 4 merge commit. If the PM uses a later head, the PM
replaces `APP_SHA` and `TAG` (tag is `mono-` plus the first 7 chars of the
SHA).
Expected output: no output. Stop if any name above is unknown.

## A. Build from the merge commit (PM)

Archive the exact merge commit and submit it with the web build file. No
agent runs this. The build file `apps/reading-advantage/cloudbuild-web.yaml`
uses the substitutions `_AR_REPO` and `_APP_SHA`. It carries no
`SERVICE_ACCOUNT_KEY`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`,
`VERTEX_PRIVATE_KEY` or `VERTEX_CLIENT_EMAIL` build argument. The Dockerfile
carries none of those names either.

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

Pin 100 % to the live revision first (it already holds 100 %; the pin locks
it):

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00817-zup=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: a pin on `reading-advantage-web-00817-zup` at 100 % with no
latest-revision routing. Stop on any other split.

List the build triggers in both regions; an armed trigger that would rebuild
the live image without a note stops the release here and again before step E:

```bash
gcloud builds triggers list --project=reading-advantage --region=asia-southeast1
gcloud builds triggers list --project=reading-advantage --region=global
```

Expected output: no armed trigger that rebuilds the live revision. Triggers
`deploy-test` and `Main` stay disabled. The PM disabled them in release 3.
Both triggers sit in region `global`, not `asia-southeast1`. The sheet
lists both regions; keep both list commands. List them here and note the
state. Stop and note any armed trigger or any trigger not in that disabled
state.

Deploy the release 4 image by digest with no traffic (PM decides: the one
live plain value `CLASSROOM_CLIENT_ID`; default is the live plain value
copied from the live service describe):

```bash
gcloud run deploy reading-advantage-web \
  --project=reading-advantage --region=asia-southeast1 \
  --image=$REPO@<DIGEST> \
  --no-traffic --tag=mono-84532ad \
  --service-account=1090865515742-compute@developer.gserviceaccount.com \
  --add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql \
  --min-instances=0 --max-instances=4 \
  --cpu=1 --memory=1Gi --concurrency=80 --timeout=3600s --cpu-boost \
  --port=8080 --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com,NEXT_PUBLIC_APP_URL=https://app.reading-advantage.com,CLASSROOM_CLIENT_ID=<live-plain-value>,CLASSROOM_REDIRECT_URI=https://app.reading-advantage.com/api/v1/classroom/oauth2/callback,FIREBASE_PROJECT_ID=reading-advantage,NEXTAUTH_URL=https://app.reading-advantage.com,TRUST_PROXY_COUNT=1,CLIENT_IP_FROM=xff-rightmost,DATABASE_POOL_MAX=3" \
  --set-secrets="DATABASE_URL=ra-web-database-url-v2:latest,ACCESS_KEY=ra-web-access-key:latest,DISCORD_WEBHOOK_URL=ra-web-discord-webhook-url:latest,GOOGLE_TEXT_TO_SPEECH_API_KEY=ra-web-google-text-to-speech-api-key:latest,CLASSROOM_CLIENT_SECRET=ra-web-classroom-client-secret:latest,OPENAI_API_KEY=ra-web-openai-api-key:latest,NEXTAUTH_SECRET=ra-web-nextauth-secret:latest"
```

Expected output: a new revision with tag `mono-84532ad` at 0 % traffic; the
live revision keeps 100 %. The lists replace the whole set, so they name
every release 4 name and no removed name. Stop on any deploy error.

Prove the revision (names only, never values):

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format="yaml(status.traffic)"
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].image)'
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].env.name)' | tr ' ' '\n' | grep -v '^$' > env-names.txt
cat env-names.txt
for n in VERTEX_PRIVATE_KEY VERTEX_CLIENT_EMAIL SERVICE_ACCOUNT_KEY FIREBASE_CLIENT_EMAIL FIREBASE_PRIVATE_KEY; do printf '%s=' "$n"; grep -c -Fx "$n" env-names.txt || true; done
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].env.valueFrom.secretKeyRef.name)' | tr ' ' '\n' | grep -v '^$' > secret-names.txt
cat secret-names.txt
for n in ra-web-vertex-private-key ra-web-service-account-key; do printf '%s=' "$n"; grep -c -Fx "$n" secret-names.txt || true; done
```

Expected output: a traffic entry with tag `mono-84532ad` at 0 % and its URL
(record it as `TAG_URL`); the image equals the digest from step A; the
env-name list (which also holds the names of secret-backed variables) shows
a count of `0` for each of the five removed env names; the secret-name list
shows a count of `0` for `ra-web-vertex-private-key` and
`ra-web-service-account-key`; the secret list equals the release 4 secret
list exactly (`ra-web-database-url-v2`, `ra-web-access-key`,
`ra-web-discord-webhook-url`, `ra-web-google-text-to-speech-api-key`,
`ra-web-classroom-client-secret`, `ra-web-openai-api-key`,
`ra-web-nextauth-secret`). `<NEW_REVISION>` comes from the deploy output
(`status.latestCreatedRevisionName`). Stop on any mismatch.

## C. Tag-URL checks (PM)

The service allows unauthenticated requests, so no identity token header is
needed; the app signs users in itself. Keep every call on the tag revision.
Passwords are typed by the PM from Secret Manager, never into a file.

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
any other status. The login body is `{success:true,user:{id,...}}`; the demo
id below comes from it (the game body carries no user id).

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

### Vertex AI path on the tag URL (one content write)

Call the translate route with `type` set to `passage`. The route calls the
Vertex model through `utils/google.ts`: `translate` in
`server/controllers/translation-controller.ts` calls
`translatePassageWithGPT` (line 182), and that helper calls
`generateObject` with `google(googleModel)` (line 335). The route uses
`protect` only, so any signed-in user may call it. The demo cookie works.
The call writes the new translation into the article record
(`translatedPassage`, line 196). The call creates content. No route deletes
one article translation. The PM runs this check on one article only.

An article proves Vertex only when it has sentences and has no `th` passage
translation yet. A response with message `Translation already exists` makes
no Vertex call. A response with message `Translation not available` makes
no Vertex call. On either response the PM sets `ARTICLE_ID` to the next id
from `articles.json` and repeats the call. Only a successful response proves
the Vertex path.

```bash
curl -s -b cookies-demo.txt -o translate.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/assistant/translate/$ARTICLE_ID" -H 'Content-Type: application/json' -d '{"type":"passage","targetLanguage":"th"}'
cat translate.json
python3 -c "import json;d=json.load(open('translate.json'));print(d.get('message'));print(len(d.get('translated_sentences') or []))"
```

Expected output: `200`, message `Translation successful`, and a sentence
count of at least 1. Stop on a `500` response. A `500` body carries the
error message only.

Log proof on the tag revision (names and counts only):

```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="reading-advantage-web" AND resource.labels.revision_name="<NEW_REVISION>" AND (textPayload:"locations/us-central1" OR jsonPayload:"locations/us-central1")' --project=reading-advantage --freshness=30m --format='value(timestamp)' | wc -l
```

Expected output: `0`. No log line on the new revision names the old region.
If the response is `500`, the PM copies only the first error line of the log
(model name and HTTP status) and stops.

### Storage upload with makePublic on the tag URL

Call the wordlist route with the admin cookie. The route is
`POST /api/v1/assistant/wordlist` with body `{"articleId":"..."}`. It uses
`protect` only. An admin account takes the staff branch in
`getWordlist` (`server/controllers/assistant-controller.ts` lines 192-193
and 230-252). That branch generates the word list and the word audio in the
request. The audio step uploads with `uploadToBucket`
(`server/utils/generators/audio-words-generator.ts` line 153), and
`uploadToBucket` calls `makePublic` (`utils/uploadToBucket.ts` line 21). The
object name is `audios-words/<articleId>.mp3` in bucket
`artifacts.reading-advantage.appspot.com`. Record that object name for later
cleanup.

Pick an article with no public word-audio object yet. The PM runs the
`gcloud storage ls` pre-check before the POST. The expected output is an
error that says it matched no objects. The command exits non-zero. If it
lists the object, the PM picks the next article id. The PM sets
`UPLOAD_ARTICLE_ID` again and repeats the pre-check.

```bash
export UPLOAD_ARTICLE_ID=$ARTICLE_ID
gcloud storage ls gs://artifacts.reading-advantage.appspot.com/audios-words/$UPLOAD_ARTICLE_ID.mp3
curl -s -b cookies-admin.txt -o wordlist.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/assistant/wordlist" -H 'Content-Type: application/json' -d "{\"articleId\":\"$UPLOAD_ARTICLE_ID\"}"
gcloud storage ls gs://artifacts.reading-advantage.appspot.com/audios-words/$UPLOAD_ARTICLE_ID.mp3
curl -s -o /dev/null -w '%{http_code}\n' -I "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/audios-words/$UPLOAD_ARTICLE_ID.mp3"
```

Expected output: a no-objects error from the first `ls`, then `200` from the
POST, then an object listing from the second `ls`, then `200` from the HEAD
request. The last `200` proves the object is public after the upload. Stop
on any other result. This path also calls the Vertex word-list generator.
The listed object after the no-objects error is the storage proof.

Fault note: an anonymous HEAD on a missing object answers `403`, not `404`.
Do not use it as the pre-check.

No read-only `getFiles` route exists. `getFiles` appears only in
`utils/deleteStories.ts` (line 26 and below), and that file serves the story
delete route. The PM does not run a delete for proof. The wordlist route
also reads the same bucket with `.exists()` before it generates
(`assistant-controller.ts` lines 166-169). That read plus the no-objects
error to listed-object change is the storage read and write proof for this
step.

Stop rule: the translate call and the wordlist upload must both pass on the
tag URL before step E. An error that mentions `Could not load the default
credentials`, `permission`, or a 404 model error in the Vertex or storage
path on the tag URL means stop. Do not move traffic. Re-check the IAM grants of
`1090865515742-compute@developer.gserviceaccount.com`
(`roles/aiplatform.user` on the project and `roles/storage.objectAdmin` on
`gs://artifacts.reading-advantage.appspot.com`, both granted 2026-12-08
04:40 ICT). Keep traffic on `reading-advantage-web-00817-zup`.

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

## G. Smoke the live public pages after the move

Run this step right after the move in step E and before step F. The demo
refresh step and the scheduler
step of release 2 are done. Do not repeat them for release 4.

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://app.reading-advantage.com/en/auth/signin
curl -s -o /dev/null -w '%{http_code}\n' https://app.reading-advantage.com/en
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://app.reading-advantage.com/api/auth/login -H 'Content-Type: application/json' -d "{\"username\":\"demo\",\"password\":\"$DEMO_PASSWORD\"}"
```

Expected output: `200` on every call. Stop and roll back on any other status.

## D. Disable old keys after the move (PM)

Run this step only after the step E traffic move passes. Run it only after
the step G smoke passes. Run it only after the watch window passes. The PM
disables the old keys exactly as listed in
`measure/tracks/credential_rotation_20261206/disable-list.md` and
`measure/tracks/credential_rotation_20261206/rotation-steps.md`. This sheet
names no key id and no value. Order rule: disable after the move, one key at
a time, record each disable in the Run record.

## F. Rollback (PM)

Return traffic to the untouched live revision:

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00817-zup=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: 100 % on `reading-advantage-web-00817-zup` in two consecutive
reads. Stop and roll back on a failed smoke, an elevated 5xx rate, an
unexpected traffic split, or a severed database attachment. The legacy
database remains the archive and is never deleted.

## Run record

PM message 2026-12-08 17:15 ICT.

- Result: release 4 passed. Traffic is on `reading-advantage-web-00820-fen` at 100 %.
- A: Cloud Build `8b4121d5-910d-4e4d-925f-e4b5e063b6a1` SUCCESS from `84532adfa` (09:53:00Z to 09:58:57Z). Digest: `sha256:eda392a07a367a46b399963027de9935dd71a54084df6e58711252f762a9fe49`.
- B: Traffic was pinned 100 % on `00817-zup`. Triggers `deploy-test` and `Main` are in region `global`, not `asia-southeast1`. Both triggers are disabled.
- B: New revision is `reading-advantage-web-00820-fen`, tag `mono-84532ad`, at 0 %. The image equals the digest. The five removed env names count 0. The secret list equals the 7 names exactly.
- C: Signin returned 200 (text count 1). Demo login returned 200 (1 cookie). Admin login returned 200. Articles, article, MCQ and SAQ returned 200. MCQ answer returned 200. Game returned 200. Xp-logs returned 200. Rating returned 200.
- Vertex translate on the tag URL returned 200. Message is `Translation successful`. Sentence count is 49. Article is `c06f8287-d7c2-5aa9-a14d-d9aaa4019734`. Log lines with `locations/us-central1` on `00820-fen` count 0.
- Storage: `gcloud storage ls` before the POST listed no object. Wordlist (admin) returned 200. `ls` after listed `gs://artifacts.reading-advantage.appspot.com/audios-words/48fa97fa-44a6-519f-bdf9-22a3282d97a6.mp3`. Anonymous HEAD returned 200 (public). Record this object for cleanup.
- E: Traffic moved to `00820-fen`, 100 % at 10:03:17Z. Public signin returned 200. `/en` returned 200. Public demo login returned 200.
- G: Smoke returned 200 on each call. The watch window to 10:09:24Z shows 0 ERROR lines and 0 5xx.
- D: Keys were disabled one at a time from 10:09:46Z to 10:11:42Z. Each check showed `disabled=True`. Keys: `f6bf8ae0` (tts-api), `0086052b` (admin-google-classroom), `2a0eff2e` (cloudsql-proxy), `b5697727`, `20849c5f`, `4ecab2b1`, `2c2815af`, `8faf734b` (firebase-adminsdk-anp0u), `c5eb3091` (database), `612cb512` (vertex-ai). No key was deleted.
- NOT disabled: `cloudsql-proxy` key `845259644e934944719d5a417de84ef7c5a55d59`. The audit log shows `cloudsql.instances.connect` with that key on 2026-11-02 (2 calls) and 2026-11-11 (3 calls). Caller IPs are `223.24.x.x`, a Thai mobile network. A person's own Cloud SQL proxy uses it. The disable list was wrong to call it proven unused.
- After the disables: live demo login returned 200. Live translate returned 200, `Translation successful` (article `8e47a15f`). Live articles returned 200. ERROR lines since the move count 0.
- Rollback target stays `00817-zup` for the core paths. Its AI and storage paths now fail too (retired models, disabled keys). That is no loss against today. Revision `00819-tih` keeps its tag at 0 %. The PM leaves it.

