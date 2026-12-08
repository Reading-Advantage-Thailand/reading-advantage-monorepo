# Reading release 5 commands (PM runs) — Gemini image model

Release 5 carries the Gemini image model in the global location.
PR #16 merged the change as merge commit
a9467e81a772e286bd0dff91cd13f05821867092 on 2026-12-08.
Release 4 (merge 84532adfa6554eeb247d406ef1bd8f51f9d15480) carried the served
Vertex text models. Release 5 adds the image model `gemini-3.1-flash-image`
in the global location. Release 5 keeps the same release-4 env and secret
lists.
The PM runs every command below. No agent runs `gcloud`, a deploy, or a traffic
move. No secret value goes into this file. Placeholders such as
`<ADMIN_PASSWORD>` are typed by the PM at the prompt or come from Secret
Manager. The PM never pastes a value into a file or a chat log.

Production facts: service `reading-advantage-web`, project `reading-advantage`,
region `asia-southeast1`, image repo
`asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web`.
The rollback target for release 5 is the revision that holds 100 % traffic
when release 5 starts. Do not guess a revision name. The PM reads it before
step A with `gcloud run services describe reading-advantage-web
--project=reading-advantage --region=asia-southeast1
--format='value(status.traffic)'` and records it as `LEGACY_REV` in the
shell setup. The PM granted the runtime service account
`roles/aiplatform.user` on the project and `roles/storage.objectAdmin` on
`gs://artifacts.reading-advantage.appspot.com` on 2026-12-08 04:40 ICT.
Revision `reading-advantage-web-00819-tih` (tag `mono-b04bb9a`) sits at 0 %.

Code facts: the Reading app builds its Vertex client in
`apps/reading-advantage/utils/google.ts`. That file passes explicit
credentials only when `VERTEX_CLIENT_EMAIL` and `VERTEX_PRIVATE_KEY` both
hold a value (lines 8-9 and 27-36). With no key pair it passes no
credentials object, so the client uses Application Default Credentials. The
same file sets the project from `FIREBASE_PROJECT_ID` (line 25) and sets the
location to `global` (line 26). It uses `googleModel` `gemini-3.5-flash`
(line 40), `googleModelAudio` `gemini-3.5-flash-lite` (line 39),
`googleFlashThinking` `gemini-3.5-flash` (line 41), `googleProPrewiew`
`gemini-3.5-flash` (line 43) and `googleImages` `gemini-3.1-flash-image`
(line 42). The PM's real calls on 2026-12-08 16:05 showed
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
(lines 53-55) are optional. No variable is added for release 5. The deploy
lists below remove only `VERTEX_CLIENT_EMAIL` from the env list and
`VERTEX_PRIVATE_KEY` and `SERVICE_ACCOUNT_KEY` from the secret list.

Image facts: `apps/reading-advantage/server/utils/generators/image-generator.ts`
calls `generateText` with `google(googleImages)`. It sets the `TEXT` and
`IMAGE` response modalities (lines 21-32). It sets `imageConfig` aspect ratio
`1:1`. It reads the image from the result files (lines 34-42). It writes
`data/images/<articleId>.png` (line 44). It uploads to
`images/<articleId>.png` (line 47). `IMAGE_URL` is `images`
(`server/constants.ts:4`). The upload calls `makePublic`
(`utils/uploadToBucket.ts:18-22`). Known limit before the step C proof: a
non-PNG response would be stored under a `.png` name. Step C stops the move
on that result.

## PM shell setup (one terminal, run first)

```bash
export PROJECT=reading-advantage REGION=asia-southeast1
export SERVICE=reading-advantage-web
export LEGACY_REV=<revision-that-holds-100pct-from-describe>
export APP_SHA=a9467e81a772e286bd0dff91cd13f05821867092
export REPO=asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web
export TAG=mono-a9467e8
export SERVICE_ACCOUNT=1090865515742-compute@developer.gserviceaccount.com
```

`APP_SHA` is the release 5 merge commit. Before step A, the PM reads the
revision at 100 % traffic with the describe command in the production facts.
The PM records that name as `LEGACY_REV`. Do not guess a revision name. If
the PM uses a later head, the PM replaces `APP_SHA` and `TAG` (tag is
`mono-` plus the first 7 chars of the SHA).
Expected output: no output. Stop if any name above is unknown.

## A. Build from the merge commit (PM)

Archive the exact merge commit and submit it with the web build file. No
agent runs this. The build file `apps/reading-advantage/cloudbuild-web.yaml`
uses the substitutions `_AR_REPO` and `_APP_SHA`. It carries no
`SERVICE_ACCOUNT_KEY`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`,
`VERTEX_PRIVATE_KEY` or `VERTEX_CLIENT_EMAIL` build argument. The Dockerfile
carries none of those names either.

```bash
mkdir -p ~/.cache/reading-release && git archive --format=tar.gz -o ~/.cache/reading-release/reading-app-sha.tar.gz $APP_SHA
gcloud builds submit ~/.cache/reading-release/reading-app-sha.tar.gz --config=apps/reading-advantage/cloudbuild-web.yaml --substitutions=_AR_REPO=web,_APP_SHA=$APP_SHA --project=reading-advantage --region=asia-southeast1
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
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=$LEGACY_REV=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: a pin on `$LEGACY_REV` at 100 % with no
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

Deploy the release 5 image by digest with no traffic (PM decides: the one
live plain value `CLASSROOM_CLIENT_ID`; default is the live plain value
copied from the live service describe):

```bash
gcloud run deploy reading-advantage-web \
  --project=reading-advantage --region=asia-southeast1 \
  --image=$REPO@<DIGEST> \
  --no-traffic --tag=mono-a9467e8 \
  --service-account=1090865515742-compute@developer.gserviceaccount.com \
  --add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql \
  --min-instances=0 --max-instances=4 \
  --cpu=1 --memory=1Gi --concurrency=80 --timeout=3600s --cpu-boost \
  --port=8080 --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com,NEXT_PUBLIC_APP_URL=https://app.reading-advantage.com,CLASSROOM_CLIENT_ID=<live-plain-value>,CLASSROOM_REDIRECT_URI=https://app.reading-advantage.com/api/v1/classroom/oauth2/callback,FIREBASE_PROJECT_ID=reading-advantage,NEXTAUTH_URL=https://app.reading-advantage.com,TRUST_PROXY_COUNT=1,CLIENT_IP_FROM=xff-rightmost,DATABASE_POOL_MAX=3" \
  --set-secrets="DATABASE_URL=ra-web-database-url-v2:latest,ACCESS_KEY=ra-web-access-key:latest,DISCORD_WEBHOOK_URL=ra-web-discord-webhook-url:latest,GOOGLE_TEXT_TO_SPEECH_API_KEY=ra-web-google-text-to-speech-api-key:latest,CLASSROOM_CLIENT_SECRET=ra-web-classroom-client-secret:latest,OPENAI_API_KEY=ra-web-openai-api-key:latest,NEXTAUTH_SECRET=ra-web-nextauth-secret:latest"
```

Expected output: a new revision with tag `mono-a9467e8` at 0 % traffic; the
live revision keeps 100 %. The lists replace the whole set, so they name
every release 5 name and no removed name. Stop on any deploy error.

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

Expected output: a traffic entry with tag `mono-a9467e8` at 0 % and its URL
(record it as `TAG_URL`); the image equals the digest from step A; the
env-name list (which also holds the names of secret-backed variables) shows
a count of `0` for each of the five removed env names; the secret-name list
shows a count of `0` for `ra-web-vertex-private-key` and
`ra-web-service-account-key`; the secret list equals the release 5 secret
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

### Image generation proof on the tag URL (one real image)

The app flow generates one real image in the request. Route
`POST /api/v1/articles/generate/custom-generate` uses the `protect` guard
(`server/controllers/auth-controller.ts:17-31`). The handler returns 401
with no signed-in user (`server/controllers/generator-controller.ts:704-714`).
It awaits `generateImage` in the request (generator-controller.ts:868). Use
the admin cookie from step C (`cookies-admin.txt`). The PM fills the genre
and topic values. Required body fields are `type`, `genre`, `topic`,
`cefrLevel` and `wordCount` (generator-controller.ts:41-48). This route is
long-running. It generates the article, the image, the questions, the audio
and the translations in one request. Allow several minutes for it.

```bash
curl -s -b cookies-admin.txt -o generate.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/generate/custom-generate" -H 'Content-Type: application/json' -d '{"type":"nonfiction","genre":"<genre>","topic":"<topic>","cefrLevel":"B1","wordCount":800}'
python3 -c "import json;print(json.load(open('generate.json'))['article']['id'])" > image-article-id.txt
cat image-article-id.txt
export IMAGE_ARTICLE_ID=$(cat image-article-id.txt)
gcloud storage ls gs://artifacts.reading-advantage.appspot.com/images/$IMAGE_ARTICLE_ID.png
curl -s -o image.bin -w '%{http_code} %{content_type} %{size_download}\n' "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/images/$IMAGE_ARTICLE_ID.png"
file image.bin
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="reading-advantage-web" AND resource.labels.revision_name="<NEW_REVISION>" AND textPayload:"Failed to generate image"' --project=reading-advantage --freshness=30m --format='value(timestamp)' | wc -l
```

Expected output: (a) the generation response is `200`; (b) `gcloud storage
ls` lists `images/$IMAGE_ARTICLE_ID.png`; (c) the anonymous curl prints `200`
with an `image/...` content type and a non-zero size; (d) `file image.bin`
shows PNG. A JPEG result stops the move. The code stores bytes under a
`.png` name. (e) The PM opens `image.bin`. It looks square. It fits the
article. The log count for `Failed to generate image` is `0`.

Stop rule: the translate call, the wordlist upload and the image proof must
all pass on the tag URL before step E. Any 404 for the model name,
`Could not load the default credentials`, `permission`, or a non-image file
stops the traffic move. Do not move traffic. Re-check the IAM grants of
`1090865515742-compute@developer.gserviceaccount.com`
(`roles/aiplatform.user` on the project and `roles/storage.objectAdmin` on
`gs://artifacts.reading-advantage.appspot.com`, both granted 2026-12-08
04:40 ICT). Keep traffic on `$LEGACY_REV`.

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
step of release 2 are done. Do not repeat them for release 5.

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
`measure/archive/credential_rotation_20261206/disable-list.md` and
`measure/archive/credential_rotation_20261206/rotation-steps.md`. This sheet
names no key id and no value. Order rule: disable after the move, one key at
a time, record each disable in the Run record.

## F. Rollback (PM)

Return traffic to the untouched live revision:

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=$LEGACY_REV=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: 100 % on `$LEGACY_REV` in two consecutive
reads. Stop and roll back on a failed smoke, an elevated 5xx rate, an
unexpected traffic split, or a severed database attachment. The legacy
database remains the archive and is never deleted.

## Run record

PM message 2026-12-08 20:35 ICT.

- Result: release 5 passed. Traffic is on `reading-advantage-web-00822-zec` at 100 %. The generation request ended 500 from two faults of card `article_generation_20261208`.
- A: Cloud Build `4e6fcc3e-f137-4974-a8ef-6719bace4e50` SUCCESS from `a9467e81a` (13:17:06Z to 13:22:12Z). Digest: `sha256:418a872619a118af5a67110a6d33c17dca4885095799ddadf4a9bea540a9c108`.
- A sheet fault: `git archive` to `/tmp` failed (tmpfs quota, a 1.7 GB archive). Step A now writes the archive under `~/.cache`.
- B: Traffic was pinned 100 % on `00820-fen`. Triggers (region `global`) are disabled.
- B: New revision is `reading-advantage-web-00822-zec`, tag `mono-a9467e8`, at 0 %. The image equals the digest. The five removed env names count 0. The secret list equals the 7 names exactly.
- C: Signin, demo login and admin login returned 200. Articles, article, MCQ, game and xp-logs returned 200.
- Vertex translate on the tag URL returned 200. Message is `Translation successful` (article `48fa97fa`).
- Storage: `gcloud storage ls` before the POST listed no object. Wordlist returned 200. `ls` after listed `audios-words/043e5005-1439-5323-93fc-8521fabc41a4.mp3`. Anonymous HEAD returned 200. Record this object for cleanup.
- Image proof: `custom-generate` (admin, nonfiction, How-to, DIY Projects, 'Building a simple bird feeder from recycled materials', B2, 500 words). Log shows `SUCCESS UPLOADING TO BUCKET: images/72b718f8-8b37-4294-90cb-3f9b2846023b.png`.
- Image object: 1855335 bytes. Anonymous GET returned 200 with `image/png`. `file` shows PNG 1024 x 1024. The PM looked at it: square, a bottle bird feeder with blue tits, fits the topic. `Failed to generate image` log lines count 0.
- Image fault: the request itself ended 500 (two faults, card `article_generation_20261208`). The image object stays as an orphan. Record it for cleanup.
- E: Traffic is `00822-zec` at 100 % at 13:29:49Z. Public signin, `/en`, demo login and articles returned 200. The watch shows 0 ERROR lines and 0 5xx.
- Rollback target is `00820-fen`.
- Cleanup list (test objects, orphan): `images/72b718f8-8b37-4294-90cb-3f9b2846023b.png`, `audios-words/043e5005-1439-5323-93fc-8521fabc41a4.mp3`, and `audios-words/48fa97fa-44a6-519f-bdf9-22a3282d97a6.mp3` of release 4.
- PR 16 checks: architecture hash step red (old, owner master_ci_green task 1.15); app check lost its runner (infrastructure); local tests 5 suites exit 0.
