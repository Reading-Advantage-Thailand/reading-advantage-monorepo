# Reading release 6 commands (PM runs) — the level gate and ffmpeg

Release 6 carries the level gate fix and ffmpeg in the runtime image.
PR #20 merged the change as merge commit
600be49d2e693db6e0d1e8e35e23df6d83ee5cd6 on 2026-12-08 15:16Z.
The level gate now compares the raw readability level with the requested
level. Sublevels such as `B1-` no longer reject an article.
`cefrLevelGap` strips a trailing `+` or `-` sign before the ladder lookup
(`generator-controller.ts:55-62`). The gate at
`generator-controller.ts:823-838` rejects with 400 `OFF_LEVEL_CONTENT` only
when the gap is more than 1. The reject body carries `requestedLevel`,
`actualLevel` and `raLevel`.
The runtime image installs ffmpeg
(`apps/reading-advantage/Dockerfile:43-44`). The ffmpeg package includes
ffprobe. The audio step uses ffprobe for chunk durations
(`audio-generator.ts:195`) and ffmpeg to join the chunks
(`audio-generator.ts:201`).
Release 5 (merge `a9467e81a`, revision `reading-advantage-web-00822-zec`
at 100 %) proved the Gemini image model. Its generation request ended 500
from the two faults. Release 6 keeps the release 5 env and secret lists.
The PM runs every command below. No agent runs `gcloud`, a deploy, or a traffic
move. No secret value goes into this file. Placeholders such as
`<ADMIN_PASSWORD>` are typed by the PM at the prompt or come from Secret
Manager. The PM never pastes a value into a file or a chat log.

Production facts: service `reading-advantage-web`, project `reading-advantage`,
region `asia-southeast1`, image repo
`asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web`.
The rollback target for release 6 is `reading-advantage-web-00822-zec`.
That revision holds 100 % traffic when release 6 starts. Do not guess a
revision name. The PM reads the live revision before step A with
`gcloud run services describe reading-advantage-web
--project=reading-advantage --region=asia-southeast1
--format='value(status.traffic)'` and records it as `LEGACY_REV` in the
shell setup. The PM granted the runtime service account
`roles/aiplatform.user` on the project and `roles/storage.objectAdmin` on
`gs://artifacts.reading-advantage.appspot.com` on 2026-12-08 04:40 ICT.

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
(lines 53-55) are optional. No variable is added for release 6. The deploy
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
export APP_SHA=600be49d2e693db6e0d1e8e35e23df6d83ee5cd6
export REPO=asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web
export TAG=mono-600be49
export SERVICE_ACCOUNT=1090865515742-compute@developer.gserviceaccount.com
```

`APP_SHA` is the release 6 merge commit. Before step A, the PM reads the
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

Deploy the release 6 image by digest with no traffic (PM decides: the one
live plain value `CLASSROOM_CLIENT_ID`; default is the live plain value
copied from the live service describe):

```bash
gcloud run deploy reading-advantage-web \
  --project=reading-advantage --region=asia-southeast1 \
  --image=$REPO@<DIGEST> \
  --no-traffic --tag=mono-600be49 \
  --service-account=1090865515742-compute@developer.gserviceaccount.com \
  --add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql \
  --min-instances=0 --max-instances=4 \
  --cpu=1 --memory=1Gi --concurrency=80 --timeout=3600s --cpu-boost \
  --port=8080 --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com,NEXT_PUBLIC_APP_URL=https://app.reading-advantage.com,CLASSROOM_CLIENT_ID=<live-plain-value>,CLASSROOM_REDIRECT_URI=https://app.reading-advantage.com/api/v1/classroom/oauth2/callback,FIREBASE_PROJECT_ID=reading-advantage,NEXTAUTH_URL=https://app.reading-advantage.com,TRUST_PROXY_COUNT=1,CLIENT_IP_FROM=xff-rightmost,DATABASE_POOL_MAX=3" \
  --set-secrets="DATABASE_URL=ra-web-database-url-v2:latest,ACCESS_KEY=ra-web-access-key:latest,DISCORD_WEBHOOK_URL=ra-web-discord-webhook-url:latest,GOOGLE_TEXT_TO_SPEECH_API_KEY=ra-web-google-text-to-speech-api-key:latest,CLASSROOM_CLIENT_SECRET=ra-web-classroom-client-secret:latest,OPENAI_API_KEY=ra-web-openai-api-key:latest,NEXTAUTH_SECRET=ra-web-nextauth-secret:latest"
```

Expected output: a new revision with tag `mono-600be49` at 0 % traffic; the
live revision keeps 100 %. The lists replace the whole set, so they name
every release 6 name and no removed name. Stop on any deploy error.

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

Expected output: a traffic entry with tag `mono-600be49` at 0 % and its URL
(record it as `TAG_URL`); the image equals the digest from step A; the
env-name list (which also holds the names of secret-backed variables) shows
a count of `0` for each of the five removed env names; the secret-name list
shows a count of `0` for `ra-web-vertex-private-key` and
`ra-web-service-account-key`; the secret list equals the release 6 secret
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

### Vertex translate regression (short call)

Call the translate route with `type` set to `passage`. The demo cookie works.
Pick an article with sentences and no `th` passage translation yet. A response
with message `Translation already exists` makes no Vertex call. Set
`ARTICLE_ID` to the next id from `articles.json` and repeat the call.

```bash
curl -s -b cookies-demo.txt -o translate.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/assistant/translate/$ARTICLE_ID" -H 'Content-Type: application/json' -d '{"type":"passage","targetLanguage":"th"}'
cat translate.json
python3 -c "import json;d=json.load(open('translate.json'));print(d.get('message'));print(len(d.get('translated_sentences') or []))"
```

Expected output: `200`, message `Translation successful`, and a sentence
count of at least 1. Stop on a `500` response.

### Wordlist regression (short call)

Call the wordlist route with the admin cookie. Pick an article with no public
word-audio object yet. The pre-check `ls` must list no object. A missing
object answers `403` to an anonymous HEAD, not `404`. Do not use HEAD as the
pre-check.

```bash
export UPLOAD_ARTICLE_ID=$ARTICLE_ID
gcloud storage ls gs://artifacts.reading-advantage.appspot.com/audios-words/$UPLOAD_ARTICLE_ID.mp3
curl -s -b cookies-admin.txt -o wordlist.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/assistant/wordlist" -H 'Content-Type: application/json' -d "{\"articleId\":\"$UPLOAD_ARTICLE_ID\"}"
gcloud storage ls gs://artifacts.reading-advantage.appspot.com/audios-words/$UPLOAD_ARTICLE_ID.mp3
curl -s -o /dev/null -w '%{http_code}\n' -I "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/audios-words/$UPLOAD_ARTICLE_ID.mp3"
```

Expected output: a no-objects error from the first `ls`, then `200` from the
POST, then an object listing, then `200` from the HEAD request. Stop on any
other result.

### End to end article proof on the tag URL (one article, full flow)

Route `POST /api/v1/articles/generate/custom-generate` uses the `protect`
guard (`app/api/v1/articles/generate/custom-generate/route.ts:16-26`). The
handler is `generateUserArticle`
(`server/controllers/generator-controller.ts:705`). It reads `type`, `genre`,
`subgenre`, `topic`, `cefrLevel` and `wordCount` from the body (lines 751-752).
It generates the image in the request (line 871). It generates the audio in
the request (line 964). A success response carries `article.id` (lines
1031-1033). The level gate rejects before the article insert (lines 823-838).
Use the admin cookie from step C (`cookies-admin.txt`). This route is
long-running. Allow several minutes for it.

Each generate request costs AI calls. The calls use Vertex text, the image
model, and TTS. Each request creates content. Record each article id for
cleanup. Deletion needs Daniel's approval.

```bash
curl -s -b cookies-admin.txt -o generate.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/generate/custom-generate" -H 'Content-Type: application/json' -d '{"type":"nonfiction","genre":"How-to","subgenre":"DIY Projects","topic":"Building a simple bird feeder from recycled materials","cefrLevel":"B2","wordCount":500}'
cat generate.json
```

Expected output: `200` and an article id in the body. Record the article id.
On `200` only, the PM runs the extract commands below. On a `400` with code
`OFF_LEVEL_CONTENT`, the PM records `requestedLevel` and `actualLevel` from
the body and follows the stop rule below. The PM does not run the extract
commands on a `400` body.

```bash
python3 -c "import json;print(json.load(open('generate.json'))['article']['id'])" > generated-article-id.txt
cat generated-article-id.txt
export GENERATED_ARTICLE_ID=$(cat generated-article-id.txt)
```

Image proof. The image code uploads to `images/<articleId>.png`
(`IMAGE_URL` is `images`, `server/constants.ts:4`).

```bash
gcloud storage ls gs://artifacts.reading-advantage.appspot.com/images/$GENERATED_ARTICLE_ID.png
curl -s -o image.bin -w '%{http_code} %{content_type} %{size_download}\n' "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/images/$GENERATED_ARTICLE_ID.png"
file image.bin
```

Expected output: the `ls` lists `images/$GENERATED_ARTICLE_ID.png`. The
anonymous GET prints `200`, an `image/png` content type, and a non-zero size.
`file image.bin` shows PNG.

Audio proof. The audio code uploads the joined mp3 to
`${AUDIO_URL}/<articleId>.mp3` (`audio-generator.ts:206`). `AUDIO_URL` is
`tts` (`server/constants.ts:3`). The object path the code builds is therefore
`tts/<articleId>.mp3`. `uploadToBucket` uploads to bucket
`artifacts.reading-advantage.appspot.com` and calls `makePublic`
(`utils/uploadToBucket.ts:12-22`).

```bash
gcloud storage ls gs://artifacts.reading-advantage.appspot.com/tts/$GENERATED_ARTICLE_ID.mp3
curl -s -o audio.bin -w '%{http_code} %{content_type} %{size_download}\n' "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/tts/$GENERATED_ARTICLE_ID.mp3"
file audio.bin
```

Expected output: the `ls` lists `tts/$GENERATED_ARTICLE_ID.mp3`. The
anonymous GET prints `200`, content type `audio/mpeg`, and a non-zero size.
`file audio.bin` shows MPEG or MP3 audio.

Log proofs on the tag revision. Run these counts right after the first
request. Record counts only.

```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="reading-advantage-web" AND resource.labels.revision_name="<NEW_REVISION>" AND textPayload:"ffprobe"' --project=reading-advantage --freshness=30m --format='value(timestamp)' | wc -l
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="reading-advantage-web" AND resource.labels.revision_name="<NEW_REVISION>" AND textPayload:"ENOENT"' --project=reading-advantage --freshness=30m --format='value(timestamp)' | wc -l
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="reading-advantage-web" AND resource.labels.revision_name="<NEW_REVISION>" AND textPayload:"OFF_LEVEL_CONTENT"' --project=reading-advantage --freshness=30m --format='value(timestamp)' | wc -l
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="reading-advantage-web" AND resource.labels.revision_name="<NEW_REVISION>" AND textPayload:"Failed to generate image"' --project=reading-advantage --freshness=30m --format='value(timestamp)' | wc -l
```

Expected output: `0` for `ffprobe`. Expected output: `0` for `ENOENT`.
Expected output: `0` for `OFF_LEVEL_CONTENT` for this request. Expected
output: `0` for `Failed to generate image`.

### Calibration check of the level gate (three more requests)

Each calibration request costs AI calls. The calls use Vertex text, the image
model, and TTS. Each request creates content on a `200`. Record each article
id for cleanup. Deletion needs Daniel's approval. The PM decides the gate
tolerance from these three results.

Genres come from the app list in `apps/reading-advantage/data/type-genre.json`.
Use 500 words in each request. Expected output is `200` in each request. A
`400` with code `OFF_LEVEL_CONTENT` is not a stop. On a `400` the PM records
`requestedLevel` and `actualLevel` from the response body.

```bash
curl -s -b cookies-admin.txt -o calib-a2.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/generate/custom-generate" -H 'Content-Type: application/json' -d '{"type":"fiction","genre":"Children'\''s Fiction","subgenre":"Animal Adventures","topic":"A lost puppy finds its way home","cefrLevel":"A2","wordCount":500}'
curl -s -b cookies-admin.txt -o calib-b1.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/generate/custom-generate" -H 'Content-Type: application/json' -d '{"type":"nonfiction","genre":"Science","subgenre":"Popular Science","topic":"How rain forms and falls to the ground","cefrLevel":"B1","wordCount":500}'
curl -s -b cookies-admin.txt -o calib-c1.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/generate/custom-generate" -H 'Content-Type: application/json' -d '{"type":"fiction","genre":"Literary Fiction","subgenre":"Character-driven","topic":"A retired lighthouse keeper writes a last letter to his home town","cefrLevel":"C1","wordCount":500}'
python3 -c "import json;d=json.load(open('calib-a2.json'));print(d.get('code'),d.get('requestedLevel'),d.get('actualLevel'));print((d.get('article') or {}).get('id'))"
python3 -c "import json;d=json.load(open('calib-b1.json'));print(d.get('code'),d.get('requestedLevel'),d.get('actualLevel'));print((d.get('article') or {}).get('id'))"
python3 -c "import json;d=json.load(open('calib-c1.json'));print(d.get('code'),d.get('requestedLevel'),d.get('actualLevel'));print((d.get('article') or {}).get('id'))"
```

The first body is A2 fiction. The second body is B1 nonfiction. The third
body is C1 fiction. On a `200` the second printed line gives the article id.
On a `400` the first printed line gives the code and both levels. The PM
records the result code of each request in the Run record.

### Stop rule for the traffic move

The first request (B2) must return `200` with image and audio objects. The
PM does not move traffic before that result. A `500` with `ffprobe` or
`ENOENT` in the logs stops the move. A missing audio object stops the move.
A non-audio file stops the move. A calibration `400` does not stop the move
by itself.

A `400` `OFF_LEVEL_CONTENT` on the first request follows this rule. The PM
tries once more with a different topic. The PM records both results. Two
`400` results in a row stop the move. The PM reports the `actualLevel`
values to the orchestrator.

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
step of release 2 are done. Do not repeat them for release 6.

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

## Cleanup list

The PM may delete the carried release 5 objects after release 6 passes;
deletion needs Daniel's approval. Carried objects (test objects and one
orphan): `images/72b718f8-8b37-4294-90cb-3f9b2846023b.png`,
`audios-words/043e5005-1439-5323-93fc-8521fabc41a4.mp3`, and
`audios-words/48fa97fa-44a6-519f-bdf9-22a3282d97a6.mp3` of release 4.
The PM records each generated article id from step C in this list. The PM
records the image object `images/<articleId>.png` for each id. The PM
records the audio object `tts/<articleId>.mp3` for each id.

PM decision 2026-12-09: the three new articles `9f2e9c78-7333-4ba5-b5be-3e32d3d1dae5`,
`02f26c1d-8d32-4f4c-8ab4-b88109d5952d` and `5a512025-8100-4d2e-b490-629c84c56a43`
are real, on-level content. Keep them. No deletion. The orphan image of
release 5, `images/72b718f8-8b37-4294-90cb-3f9b2846023b.png`, stays on the
list for a later cleanup task. Deletion needs Daniel's approval.

## Run record

PM message 2026-12-09 02:10 ICT.

- Result: release 6 passed. Traffic is on `reading-advantage-web-00824-jux` at 100 %. The level gate tolerance stays at one level (PM decision). The B1 result is the gate doing its job.
- A: Cloud Build `f96b5f59-75c7-4e2e-8615-7c4279070d84` SUCCESS from `600be49d2`. Digest: `sha256:02feca12b7a8c9d37c47d1e81fb4a7c7844b9e099a7ea7ab35be9f94f027ec5e`.
- B: Traffic was pinned 100 % on `00822-zec`. Triggers (region `global`) are disabled.
- B: New revision is `reading-advantage-web-00824-jux`, tag `mono-600be49`, at 0 %. The image equals the digest. The five removed env names count 0. The secret list equals the 7 names exactly.
- C: Signin, demo login and admin login returned 200. Articles, article, MCQ, game and xp-logs returned 200.
- Vertex translate on the tag URL returned 200. Message is `Translation successful` (article `043e5005`). Wordlist is not repeated. Release 5 proved it on the same storage code.
- End to end article proof: admin, B2, How-to, DIY Projects, bird feeder, 500 words returned 200 in 125 s. Article id `9f2e9c78-7333-4ba5-b5be-3e32d3d1dae5`.
- Image object: `images/9f2e9c78-7333-4ba5-b5be-3e32d3d1dae5.png` listed. Anonymous GET returned 200 with `image/png`, 1772363 bytes. `file` shows PNG 1024 x 1024.
- Audio object: `tts/9f2e9c78-7333-4ba5-b5be-3e32d3d1dae5.mp3` listed. Anonymous GET returned 200 with `audio/mpeg`, 774285 bytes. `file` shows MPEG layer III.
- Log counts on `00824-jux`: `ffprobe` 0, `ENOENT` 0, `OFF_LEVEL_CONTENT` 0, `Failed to generate image` 0.
- Calibration: A2 fiction returned 200 (calculated `A2-`, article `02f26c1d-8d32-4f4c-8ab4-b88109d5952d`). B1 nonfiction science returned 400 `OFF_LEVEL_CONTENT` (actual `A1`, a real gap of two levels). C1 fiction returned 200 (`C1+`, article `5a512025-8100-4d2e-b490-629c84c56a43`).
- PM decision: the tolerance stays at one level. The B1 result is the gate doing its job.
- E: Traffic is `00824-jux` at 100 % at 19:07:40Z. Public signin, `/en`, demo login and articles returned 200. The watch shows 0 ERROR lines and 0 5xx.
- Rollback target is `00822-zec`.
- Cleanup list: the three new articles (`9f2e9c78`, `02f26c1d`, `5a512025`) are real, on-level content. Keep them. No deletion. The orphan image of release 5, `images/72b718f8-8b37-4294-90cb-3f9b2846023b.png`, stays on the list for a later cleanup task. Deletion needs Daniel's approval.
