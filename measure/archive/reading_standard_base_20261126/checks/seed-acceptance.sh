#!/usr/bin/env bash
# seed-acceptance.sh — live acceptance check for every child criterion.
#
# Live run (default): free-port preflight on loopback 31878, static source
# observations from demo-seed.ts, then — only when the static content exists —
# the isolated database reading_advantage_demo_review, two seed runs, the
# eight demo logins with a cookie jar, and the article and question
# endpoints. Exit 1 is a data assertion from a real observation. Exit 2 is a
# setup failure (missing file, busy port, missing image or database) reached
# only after the static content passes, so the current Red run fails on a
# real assertion, not on setup.
# Self-test: bash .../seed-acceptance.sh --self-test proves the assertion
# engine passes the good fixture and fails the bad fixture.
# Usage: bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh [--self-test]
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TRACK_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
if [ ! -d "$REPO_ROOT/apps/reading-advantage" ]; then
  REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
fi

PORT="31878"
DB_NAME="reading_advantage_demo_review"
DB_URL="postgresql://postgres:postgres@localhost:5432/${DB_NAME}"
IMAGE="reading-standard-base-review:local"
# Shell-scoped container id for the EXIT trap. It stays set (possibly
# empty) for the whole invocation so cleanup never reads an unbound
# function-local variable.
CID=""
DEMO_SEED="$REPO_ROOT/apps/reading-advantage/scripts/seed/demo-seed.ts"
FIXTURES="$SCRIPT_DIR/fixtures/seed-acceptance"

FAILED=0
PASS_COUNT=0
FAIL_COUNT=0
RESULTS=()
reached_seeds=0

pass() {
  RESULTS+=("PASS: $1")
  PASS_COUNT=$((PASS_COUNT + 1))
}

fail() {
  RESULTS+=("FAIL: $1")
  FAIL_COUNT=$((FAIL_COUNT + 1))
  FAILED=1
}

grep_count() {
  grep -c -F "$1" "$2" 2>/dev/null || true
}

# seed_verdict prints real source observations for a seed file and returns
# the failure count. No literal passes or fails: every number comes from grep.
seed_verdict() {
  local seed_file="$1"
  local label="$2"
  local failed=0
  local inserts updates passage summary image thai mcq sa laq vocab defi

  inserts=$(grep_count 'insert(articles)' "$seed_file")
  updates=$(grep_count 'update(articles)' "$seed_file")
  passage=$(grep_count 'passage' "$seed_file")
  summary=$(grep_count 'summary' "$seed_file")
  image=$(( $(grep_count 'imageDescription' "$seed_file") + $(grep_count 'image_description' "$seed_file") ))
  thai=$(( $(grep_count 'translatedPassage' "$seed_file") + $(grep_count 'translatedSummary' "$seed_file") ))
  mcq=$(grep_count 'multipleChoiceQuestions' "$seed_file")
  sa=$(grep_count 'shortAnswerQuestions' "$seed_file")
  laq=$(grep_count 'longAnswerQuestions' "$seed_file")
  vocab=$(grep_count 'vocabulary' "$seed_file")
  defi=$(grep_count 'definition' "$seed_file")

  echo "label=${label} seed_article_inserts=${inserts} seed_article_updates=${updates} seed_passage_refs=${passage} seed_summary_refs=${summary} seed_image_refs=${image} seed_thai_refs=${thai} seed_mcq_refs=${mcq} seed_sa_refs=${sa} seed_la_refs=${laq} seed_vocab_refs=${vocab} seed_definition_refs=${defi}"

  if [ "$((inserts + updates))" -ge 1 ]; then
    echo "label=${label} article_write=1 result=pass"
  else
    echo "label=${label} article_write=0 result=fail"
    failed=$((failed + 1))
  fi
  if [ "$passage" -ge 1 ]; then
    echo "label=${label} passage_step=1 result=pass"
  else
    echo "label=${label} passage_step=0 result=fail"
    failed=$((failed + 1))
  fi
  if [ "$summary" -ge 1 ] && [ "$image" -ge 1 ]; then
    echo "label=${label} summary_image_step=1 result=pass"
  else
    echo "label=${label} summary_image_step=0 result=fail"
    failed=$((failed + 1))
  fi
  if [ "$thai" -ge 1 ]; then
    echo "label=${label} thai_step=1 result=pass"
  else
    echo "label=${label} thai_step=0 result=fail"
    failed=$((failed + 1))
  fi
  if [ "$mcq" -ge 1 ] && [ "$sa" -ge 1 ] && [ "$laq" -ge 1 ]; then
    echo "label=${label} question_step=1 result=pass"
  else
    echo "label=${label} question_step=0 result=fail"
    failed=$((failed + 1))
  fi
  if [ "$vocab" -ge 1 ] && [ "$defi" -ge 1 ]; then
    echo "label=${label} wordshape_step=1 result=pass"
  else
    echo "label=${label} wordshape_step=0 result=fail"
    failed=$((failed + 1))
  fi
  return "$failed"
}

# dump_live_dataset writes the real seeded article rows from the isolated
# database reading_advantage_demo_review into a dataset JSON file that
# dataset_eval parses. It uses read-only SELECT statements through the
# review postgres container. It returns 0 when rows were dumped (even an
# empty table, which is a real observation), and 2 when the container,
# database, or SQL layer is unavailable (setup, not a content verdict).
dump_live_dataset() {
  local out_file="$1"
  local container="reading-review-pg"
  local sql="select coalesce(json_agg(t.row), '[]') from (select json_build_object('id', a.id, 'title', a.title, 'genre', a.genre, 'passage', a.passage, 'summary', a.summary, 'image_description', a.image_description, 'translatedPassage', a.translated_passage, 'translatedSummary', a.translated_summary, 'questions', json_build_object('mcq', (select coalesce(json_agg(json_build_object('id', q.id, 'question', q.question, 'options', q.options, 'correctAnswer', q.correct_answer)), '[]'::json) from multiple_choice_questions q where q.article_id = a.id), 'sa', (select coalesce(json_agg(json_build_object('id', q.id, 'question', q.question)), '[]'::json) from short_answer_questions q where q.article_id = a.id), 'la', (select coalesce(json_agg(json_build_object('id', q.id, 'question', q.question)), '[]'::json) from long_answer_questions q where q.article_id = a.id)), 'words', a.words) as row from articles a where a.is_public = true) t;"
  local raw
  raw="$(mktemp)"
  if ! docker exec -i "$container" psql -U postgres -d "$DB_NAME" -tA -c "$sql" 2>/dev/null > "$raw"; then
    rm -f "$raw"
    echo "seed_db_unavailable=1 container=$container db=$DB_NAME result=setup"
    return 2
  fi
  if ! python3 - "$raw" "$out_file" <<'PY'
import json, sys
raw_path, out_path = sys.argv[1], sys.argv[2]
with open(raw_path, encoding="utf-8") as fh:
    text = fh.read().strip()
if not text:
    rows = []
else:
    rows = json.loads(text)
if rows is None:
    rows = []
if not isinstance(rows, list):
    sys.exit(1)
with open(out_path, "w", encoding="utf-8") as fh:
    json.dump(rows, fh)
PY
  then
    rm -f "$raw"
    echo "seed_db_unavailable=1 container=$container db=$DB_NAME result=setup"
    return 2
  fi
  rm -f "$raw"
  return 0
}
# body_has_marker checks a buffered response body file for a marker with
# grep on the file, never on a stream. A piped `curl | grep -q` under
# `set -o pipefail` fails with curl exit 23 when grep closes the pipe at
# the first match of a large page, even though the marker is present.
body_has_marker() {
  local body_file="$1"
  local marker="$2"
  [ -f "$body_file" ] && grep -qi "$marker" "$body_file"
}

# require_jar fails when the cookie jar is missing at endpoint-check time,
# so the article and question requests never run unauthenticated.
require_jar() {
  local jar_path="$1"
  if [ -f "$jar_path" ] && [ -s "$jar_path" ]; then
    echo "seed_jar_present=1 result=pass"
    return 0
  fi
  echo "seed_jar_present=0 result=fail"
  return 1
}
# merge_live_row combines one wrapped detail body ({ article: {...} } or a
# bare article object) with the real seeded question and word rows for that
# article into the one-row dataset that dataset_eval parses. Returns 1 when
# either side is not JSON or the article object is missing.
merge_live_row() {
  python3 - "$1" "$2" <<'PY'
import json, sys
detail_path, db_path = sys.argv[1], sys.argv[2]
with open(detail_path, encoding="utf-8") as fh:
    body = json.load(fh)
article = body.get("article") if isinstance(body, dict) and isinstance(body.get("article"), dict) else body
if not isinstance(article, dict):
    sys.exit(1)
with open(db_path, encoding="utf-8") as fh:
    db_text = fh.read().strip()
db = json.loads(db_text) if db_text else {}
if not isinstance(db, dict):
    sys.exit(1)
row = {
    "id": article.get("id"),
    "title": article.get("title"),
    "genre": article.get("genre"),
    "passage": article.get("passage"),
    "summary": article.get("summary"),
    "image_description": article.get("image_description"),
    "translatedPassage": article.get("translatedPassage"),
    "translatedSummary": article.get("translatedSummary"),
    "questions": {
        "mcq": [{"id": q["id"], "question": q.get("question", ""), "options": q.get("options", []), "correctAnswer": q.get("correctAnswer", 0)} for q in db.get("mcq", [])],
        "sa": [{"id": q["id"], "question": q.get("question", ""), "options": q.get("options", []), "correctAnswer": q.get("correctAnswer", 0)} for q in db.get("sa", [])],
        "la": [{"id": q["id"], "question": q.get("question", ""), "options": q.get("options", []), "correctAnswer": q.get("correctAnswer", 0)} for q in db.get("la", [])],
    },
    "words": db.get("words") or [],
}
with open(detail_path, "w", encoding="utf-8") as fh:
    json.dump([row], fh)
PY
}

# counts_snapshot writes per-table row counts from the isolated database
# after one seed run. Read-only. Returns 2 when the database is
# unavailable (setup), 0 with a JSON snapshot otherwise.
counts_snapshot() {
  local out_file="$1"
  local sql="select json_build_object('articles', (select count(*) from articles where is_public = true), 'users', (select count(*) from users), 'mcq', (select count(*) from multiple_choice_questions), 'sa', (select count(*) from short_answer_questions), 'laq', (select count(*) from long_answer_questions), 'activity', (select count(*) from user_activity));"
  if ! docker exec -i reading-review-pg psql -U postgres -d "$DB_NAME" -tA -c "$sql" 2>/dev/null > "$out_file"; then
    echo "seed_counts_unavailable=1 db=$DB_NAME result=setup"
    return 2
  fi
  return 0
}

# counts_validate rejects an empty snapshot, a missing key, or a
# non-integer count, so a silent or partial count can never pass as
# stable. Prints labeled integers and returns the failure count.
counts_validate() {
  local file="$1"
  local label="$2"
  python3 - "$file" "$label" <<'PY'
import json, sys
path, label = sys.argv[1], sys.argv[2]
try:
    rows = json.load(open(path, encoding="utf-8"))
except Exception as exc:
    print("label=%s counts_readable=0 reason=%s" % (label, exc))
    sys.exit(2)
failed = 0
if not isinstance(rows, dict) or len(rows) == 0:
    print("label=%s counts_nonempty=0 result=fail" % label)
    sys.exit(1)
print("label=%s counts_nonempty=1 result=pass" % label)
for key in ("articles", "users", "mcq", "sa", "laq", "activity"):
    value = rows.get(key, None)
    ok = isinstance(value, int) and not isinstance(value, bool) and value >= 0
    print("label=%s counts_%s_valid=%d" % (label, key, 1 if ok else 0))
    if not ok:
        failed += 1
if failed == 0:
    print("label=%s counts_valid=1 result=pass" % label)
else:
    print("label=%s counts_valid=0 result=fail" % label)
sys.exit(failed)
PY
}

# counts_compare asserts two seed runs left identical row counts, so a
# repeat run neither duplicates nor drops activity rows. Prints every
# count with a labeled integer and returns the failure count.
counts_compare() {
  local first="$1"
  local second="$2"
  local label="$3"
  python3 - "$first" "$second" "$label" <<'PY'
import json, sys
first_path, second_path, label = sys.argv[1], sys.argv[2], sys.argv[3]
try:
    first = json.load(open(first_path, encoding="utf-8"))
    second = json.load(open(second_path, encoding="utf-8"))
except Exception as exc:
    print("label=%s counts_readable=0 reason=%s" % (label, exc))
    sys.exit(2)
if not isinstance(first, dict) or not isinstance(second, dict):
    print("label=%s counts_shape=0 result=fail" % label)
    sys.exit(1)
failed = 0
for key in ("articles", "users", "mcq", "sa", "laq", "activity"):
    one = first.get(key, -1)
    two = second.get(key, -1)
    print("label=%s %s_run1=%s %s_run2=%s" % (label, key, one, key, two))
    if one != two:
        failed += 1
print("label=%s counts_stable=%d" % (label, 1 if failed == 0 else 0))
if failed == 0:
    print("label=%s counts_match=1 result=pass" % label)
else:
    print("label=%s counts_match=0 result=fail" % label)
sys.exit(failed)
PY
}

# api_arrays parses the saved mcq, sa, and laq endpoint bodies. It checks
# the arrays themselves instead of discarding the responses. Returns the
# failure count.
api_arrays() {
  local mcq_file="$1"
  local sa_file="$2"
  local laq_file="$3"
  local label="$4"
  python3 - "$mcq_file" "$sa_file" "$laq_file" "$label" <<'PY'
import json, sys
mcq_path, sa_path, laq_path, label = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
failed = 0
try:
    mcq = json.load(open(mcq_path, encoding="utf-8"))
    sa = json.load(open(sa_path, encoding="utf-8"))
    laq = json.load(open(laq_path, encoding="utf-8"))
except Exception as exc:
    print("label=%s api_readable=0 reason=%s" % (label, exc))
    sys.exit(2)
results = mcq.get("results") if isinstance(mcq, dict) else None
mcq_ok = isinstance(results, list) and len(results) > 0 and all(
    isinstance(q, dict) and isinstance(q.get("question"), str) and q["question"].strip() for q in results)
print("label=%s mcq_api_n=%d mcq_api_ok=%d" % (label, len(results) if isinstance(results, list) else -1, 1 if mcq_ok else 0))
if not mcq_ok:
    print("label=%s mcq_api=0 result=fail" % label)
    failed += 1
else:
    print("label=%s mcq_api=1 result=pass" % label)
for name, body in (("sa", sa), ("laq", laq)):
    result = body.get("result") if isinstance(body, dict) else None
    ok = isinstance(result, dict) and isinstance(result.get("question"), str) and result["question"].strip() != ""
    print("label=%s %s_api_ok=%d" % (label, name, 1 if ok else 0))
    if not ok:
        print("label=%s %s_api=0 result=fail" % (label, name))
        failed += 1
    else:
        print("label=%s %s_api=1 result=pass" % (label, name))
sys.exit(failed)
PY
}
# sql_projection_check verifies every q.<column> selected from a question
# table exists in the static per-table column fixture taken from
# packages/db/src/schema/questions.ts. A wrong column fails the self-test.
sql_projection_check() {
  local script_file="$1"
  local label="$2"
  python3 - "$script_file" "$label" <<'PY'
import re, sys
path, label = sys.argv[1], sys.argv[2]
text = open(path, encoding="utf-8").read()
allowed = {
  "multiple_choice_questions": {"id", "question", "options", "correct_answer"},
  "short_answer_questions": {"id", "question"},
  "long_answer_questions": {"id", "question"},
}
failed = 0
checked = 0
for m in re.finditer(r"\(select\s+coalesce\(json_agg\(json_build_object\((.*?)\)\s*,\s*'\[\]'::json\)\s*from\s+(multiple_choice_questions|short_answer_questions|long_answer_questions)\s+q\s+where", text, re.S):
    proj, table = m.group(1), m.group(2)
    cols = re.findall(r"q\.([a-z_]+)", proj)
    for col in cols:
        checked += 1
        ok = col in allowed[table]
        print("label=%s table=%s column=%s ok=%d" % (label, table, col, 1 if ok else 0))
        if not ok:
            failed += 1
print("label=%s sql_columns_checked=%d" % (label, checked))
if checked == 0:
    print("label=%s sql_columns_found=0 result=fail" % label)
    sys.exit(1)
if failed == 0:
    print("label=%s sql_projection=1 result=pass" % label)
else:
    print("label=%s sql_projection=0 result=fail" % label)
sys.exit(failed)
PY
}
# dataset_eval prints real dataset observations for an articles JSON file
# (an array of article objects) and returns the failure count. Thresholds
# follow plan P2.7: 3 or more articles, 150 to 300 words, summary, image
# description, Thai translation, 3 to 5 MCQ with 2 SA and 1 LA per article,
# and the canonical { vocabulary, definition } word shape.
dataset_eval() {
  local json_file="$1"
  local label="$2"
  local mode="${3:-dataset}"
  python3 - "$json_file" "$label" "$mode" <<'PY'
import json, sys
path, label, mode = sys.argv[1], sys.argv[2], sys.argv[3]
single = (mode == "single")
floor_n = 1 if single else 3
try:
    with open(path, encoding="utf-8") as fh:
        rows = json.load(fh)
except Exception as exc:
    print("label=%s dataset_readable=0 reason=%s" % (label, exc))
    sys.exit(2)
if not isinstance(rows, list):
    print("label=%s dataset_is_list=0 result=fail" % label)
    sys.exit(1)
failed = 0
n = len(rows)
print("label=%s articles_checked=%d" % (label, n))
if n < floor_n:
    print("label=%s articles_floor=0 result=fail" % label)
    failed += 1
else:
    print("label=%s articles_floor=1 result=pass" % label)
word_counts = []
summ = img = thai = 0
mcq_vals = []
sa_vals = []
la_vals = []
shape = 1
import re as _re
THAI_RE = _re.compile(r'[\u0e00-\u0e7f]')
STOP = {"about", "with", "from", "that", "this", "shows", "show", "simple", "example", "examples", "everyday", "careful", "observation", "article", "articles", "sample", "story", "stories", "reading", "topic", "topics", "main", "idea", "name", "title", "what", "which", "name", "explain", "notice", "learner", "learners", "practice", "notion"}
distinct_ratios = []
thai_script_ok = 1
th_texts = []
topic_ok = 0
aligned_ok = 0
genre_title_ok = 0
summaries = []
skeletons = []
first_mcq_ok = 0
GENERIC_SUMMARIES = {"\u0e19\u0e35\u0e48\u0e04\u0e37\u0e2d\u0e2a\u0e23\u0e38\u0e1b\u0e15\u0e31\u0e27\u0e2d\u0e22\u0e48\u0e32\u0e07"}
for row in rows:
    if not isinstance(row, dict):
        shape = 0
        continue
    passage = row.get("passage") or ""
    word_counts.append(len(passage.split()))
    sentences = [s.strip() for s in _re.split(r'[.!?…]+', passage) if s.strip()]
    if sentences:
        distinct_ratios.append(len(set(sentences)) * 100 // len(sentences))
    else:
        distinct_ratios.append(0)
    if isinstance(row.get("summary"), str) and row["summary"].strip():
        summ += 1
    if isinstance(row.get("image_description"), str) and row["image_description"].strip():
        img += 1
    tp = row.get("translatedPassage") or {}
    ts = row.get("translatedSummary") or {}
    th_strings = []
    en_list = []
    th_list = []
    if isinstance(tp, dict) and isinstance(tp.get("th"), list):
        th_list = [s for s in tp["th"] if isinstance(s, str) and s.strip()]
        th_strings += th_list
    if isinstance(tp, dict) and isinstance(tp.get("en"), list):
        en_list = [s for s in tp["en"] if isinstance(s, str)]
    if isinstance(ts, dict) and isinstance(ts.get("th"), str) and ts["th"].strip():
        th_strings.append(ts["th"])
    has_th = len(th_strings) > 0
    if has_th:
        thai += 1
        th_texts.append("\n".join(th_strings))
        for s in th_strings:
            if not THAI_RE.search(s):
                thai_script_ok = 0
    else:
        thai_script_ok = 0
    questions = row.get("questions") or {}
    mcq = questions.get("mcq") if isinstance(questions, dict) else None
    sac = questions.get("sa") if isinstance(questions, dict) else None
    lac = questions.get("la") if isinstance(questions, dict) else None
    mcq_vals.append(len(mcq) if isinstance(mcq, list) else -1)
    sa_vals.append(len(sac) if isinstance(sac, list) else -1)
    la_vals.append(len(lac) if isinstance(lac, list) else -1)
    stems = []
    for group in (mcq, sac, lac):
        if isinstance(group, list):
            for q in group:
                if isinstance(q, dict) and isinstance(q.get("question"), str) and q["question"].strip():
                    stems.append(q["question"])
    title = row.get("title") or ""
    title_words = [w.lower() for w in _re.findall(r'[A-Za-z]+', title) if len(w) >= 5 and w.lower() not in STOP]
    passage_low = passage.lower()
    if title_words and any(w in passage_low and any(w in s.lower() for s in stems) for w in title_words):
        topic_ok += 1
    genre = row.get("genre") or ""
    if isinstance(genre, str) and genre and genre in title:
        genre_title_ok += 1
    if isinstance(en_list, list) and en_list and len(th_list) == len(en_list):
        aligned_ok += 1
    summary_text = row.get("summary") if isinstance(row.get("summary"), str) else ""
    if summary_text.strip():
        summaries.append(summary_text)
    skeleton = _re.sub(r'\d+', '#', passage_low)
    for w in title_words:
        skeleton = skeleton.replace(w, '')
    skeletons.append((genre if isinstance(genre, str) else "", skeleton))
    first_mcq = mcq[0] if isinstance(mcq, list) and mcq else None
    if isinstance(first_mcq, dict) and isinstance(first_mcq.get("options"), list):
        options = first_mcq["options"]
        correct = first_mcq.get("correctAnswer", first_mcq.get("correct_answer"))
        if (len(options) > 0 and len(set(str(o) for o in options)) == len(options)
                and isinstance(correct, int) and 0 <= correct < len(options)):
            first_mcq_ok += 1
    words = row.get("words") or []
    if not isinstance(words, list):
        shape = 0
        continue
    for word in words:
        if not isinstance(word, dict) or not isinstance(word.get("vocabulary"), str):
            shape = 0
            break
        defi = word.get("definition")
        if not isinstance(defi, dict) or not isinstance(defi.get("en"), str):
            shape = 0
            break
wmin = min(word_counts) if word_counts else 0
wmax = max(word_counts) if word_counts else 0
print("label=%s passage_words_min=%d passage_words_max=%d" % (label, wmin, wmax))
if n >= floor_n and wmin >= 150 and wmax <= 300:
    print("label=%s passage_range=1 result=pass" % label)
else:
    print("label=%s passage_range=0 result=fail" % label)
    failed += 1
print("label=%s summary_present=%d image_description_present=%d thai_translation_present=%d translated_articles=%d" % (label, summ, img, thai, thai))
if n >= floor_n and summ == n and img == n and thai == n:
    print("label=%s content_fields=1 result=pass" % label)
else:
    print("label=%s content_fields=0 result=fail" % label)
    failed += 1
qmin = min(mcq_vals) if mcq_vals else 0
qmax = max(mcq_vals) if mcq_vals else 0
in_range = sum(1 for v in mcq_vals if 3 <= v <= 5)
exact_five = sum(1 for v in mcq_vals if v == 5)
samin = min(sa_vals) if sa_vals else 0
samax = max(sa_vals) if sa_vals else 0
lamin = min(la_vals) if la_vals else 0
lamax = max(la_vals) if la_vals else 0
dmin = min(distinct_ratios) if distinct_ratios else 0
thai_distinct = len(set(th_texts)) if th_texts else 0
print("label=%s mcq_min=%d mcq_max=%d mcq_articles_in_range=%d mcq_exact_five=%d sa_count=%d sa_max=%d la_count=%d la_max=%d" % (label, qmin, qmax, in_range, exact_five, samin, samax, lamin, lamax))
if n >= floor_n and in_range == n and samin == 2 and lamin == 1:
    print("label=%s question_shape=1 result=pass" % label)
else:
    print("label=%s question_shape=0 result=fail" % label)
    failed += 1
print("label=%s distinct_ratio_min_x100=%d" % (label, dmin))
if n >= floor_n and dmin >= 70:
    print("label=%s distinct_sentences=1 result=pass" % label)
else:
    print("label=%s distinct_sentences=0 result=fail" % label)
    failed += 1
print("label=%s thai_script_ok=%d thai_passages_distinct=%d" % (label, 1 if thai_script_ok else 0, thai_distinct))
if n >= floor_n and thai_script_ok and thai_distinct == n:
    print("label=%s thai_content=1 result=pass" % label)
else:
    print("label=%s thai_content=0 result=fail" % label)
    failed += 1
print("label=%s topic_word_ok=%d" % (label, topic_ok))
if n >= floor_n and topic_ok == n:
    print("label=%s topic_words=1 result=pass" % label)
else:
    print("label=%s topic_words=0 result=fail" % label)
    failed += 1
if n >= floor_n and exact_five == n and samax == 2 and lamax == 1:
    print("label=%s question_exact=1 result=pass" % label)
else:
    print("label=%s question_exact=0 result=fail" % label)
    failed += 1
print("label=%s thai_en_aligned=%d" % (label, aligned_ok))
if n >= floor_n and aligned_ok == n:
    print("label=%s thai_aligned=1 result=pass" % label)
else:
    print("label=%s thai_aligned=0 result=fail" % label)
    failed += 1
generic_hit = sum(1 for s in summaries if s.strip() in GENERIC_SUMMARIES)
print("label=%s summaries_distinct=%d summaries_generic=%d" % (label, len(set(summaries)) if summaries else 0, generic_hit))
if n >= floor_n and len(summaries) == n and len(set(summaries)) == n and generic_hit == 0:
    print("label=%s summary_specific=1 result=pass" % label)
else:
    print("label=%s summary_specific=0 result=fail" % label)
    failed += 1
print("label=%s genre_title_ok=%d" % (label, genre_title_ok))
if n >= floor_n and genre_title_ok == n:
    print("label=%s genre_title=1 result=pass" % label)
else:
    print("label=%s genre_title=0 result=fail" % label)
    failed += 1
print("label=%s first_mcq_single=%d" % (label, first_mcq_ok))
if n >= floor_n and first_mcq_ok == n:
    print("label=%s first_mcq_single=1 result=pass" % label)
else:
    print("label=%s first_mcq_single=0 result=fail" % label)
    failed += 1
if n >= 2:
    cross_ok = True
    for i in range(n):
        for j in range(i + 1, n):
            gi, si = skeletons[i]
            gj, sj = skeletons[j]
            if gi and gj and gi != gj and si == sj:
                cross_ok = False
    print("label=%s cross_genre_distinct=%d" % (label, 1 if cross_ok else 0))
    if cross_ok:
        print("label=%s cross_genre=1 result=pass" % label)
    else:
        print("label=%s cross_genre=0 result=fail" % label)
        failed += 1
print("label=%s word_shape_ok=%d" % (label, 1 if (n >= floor_n and shape == 1) else 0))
if n >= floor_n and shape == 1:
    print("label=%s word_shape=1 result=pass" % label)
else:
    print("label=%s word_shape=0 result=fail" % label)
    failed += 1
sys.exit(failed)
PY
}

db_reachable() {
  python3 - <<'PY'
import socket
sock = socket.socket()
sock.settimeout(3)
try:
    sock.connect(("127.0.0.1", 5432))
    print("db_tcp=1")
    raise SystemExit(0)
except Exception:
    print("db_tcp=0")
    raise SystemExit(1)
PY
}

run_self_test() {
  reached_seeds=1
  local good_seed="$FIXTURES/good/seed-stub.ts"
  local bad_seed="$FIXTURES/bad/seed-stub.ts"
  local good_json="$FIXTURES/good/articles.json"
  local bad_json="$FIXTURES/bad/articles.json"
  local counts_same1="$FIXTURES/counts/run1.json"
  local counts_same2="$FIXTURES/counts/run2_same.json"
  local counts_changed="$FIXTURES/counts/run2_changed.json"
  local api_mcq="$FIXTURES/api/mcq.json"
  local api_sa="$FIXTURES/api/sa.json"
  local api_laq="$FIXTURES/api/laq.json"
  local api_mcq_empty="$FIXTURES/api/mcq_empty.json"
  local api_sa_empty="$FIXTURES/api/sa_empty.json"
  local api_laq_empty="$FIXTURES/api/laq_empty.json"
  local rc=0

  for path in "$good_seed" "$bad_seed" "$good_json" "$bad_json" "$FIXTURES/live/good.json" "$FIXTURES/live/short.json" "$FIXTURES/bad/repeated-content.json" "$FIXTURES/bad/misaligned.json" "$FIXTURES/bad/generic-summary.json" "$FIXTURES/bad/sports-duplicate.json" "$FIXTURES/bad/remapped-genre.json" "$FIXTURES/bad/same-across-genres.json" "$counts_same1" "$counts_same2" "$counts_changed" "$api_mcq" "$api_sa" "$api_laq" "$api_mcq_empty" "$api_sa_empty" "$api_laq_empty"; do
    if [ ! -f "$path" ]; then
      echo "seed_selftest_setup_error=1 reason=fixture_missing file=$path"
      return 2
    fi
  done

  echo "=== self-test: good seed stub passes ==="
  rc=0
  seed_verdict "$good_seed" "selftest-good-seed" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test good seed stub passes"
  else
    fail "self-test good seed stub fails with fail=$rc"
  fi

  echo "=== self-test: bad seed stub fails ==="
  rc=0
  seed_verdict "$bad_seed" "selftest-bad-seed" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test bad seed stub fails with fail=$rc"
  else
    fail "self-test bad seed stub passed unexpectedly"
  fi

  echo "=== self-test: good dataset passes ==="
  rc=0
  dataset_eval "$good_json" "selftest-good-data" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test good dataset passes"
  else
    fail "self-test good dataset fails with fail=$rc"
  fi

  echo "=== self-test: bad dataset fails ==="
  rc=0
  dataset_eval "$bad_json" "selftest-bad-data" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test bad dataset fails with fail=$rc"
  else
    fail "self-test bad dataset passed unexpectedly"
  fi

  echo "=== self-test: live-shaped dataset passes ==="
  rc=0
  dataset_eval "$FIXTURES/live/good.json" "selftest-live-good" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test live-shaped dataset passes"
  else
    fail "self-test live-shaped dataset fails with fail=$rc"
  fi

  echo "=== self-test: short seeded rows fail ==="
  rc=0
  dataset_eval "$FIXTURES/live/short.json" "selftest-live-short" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test short seeded rows fail with fail=$rc"
  else
    fail "self-test short seeded rows passed unexpectedly"
  fi

  echo "=== self-test: repeated generic content fails ==="
  rc=0
  dataset_eval "$FIXTURES/bad/repeated-content.json" "selftest-repeated" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test repeated generic content fails with fail=$rc"
  else
    fail "self-test repeated generic content passed unexpectedly"
  fi

  echo "=== self-test: misaligned Thai fails ==="
  rc=0
  dataset_eval "$FIXTURES/bad/misaligned.json" "selftest-misaligned" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test misaligned Thai fails with fail=$rc"
  else
    fail "self-test misaligned Thai passed unexpectedly"
  fi

  echo "=== self-test: generic summaries fail ==="
  rc=0
  dataset_eval "$FIXTURES/bad/generic-summary.json" "selftest-generic" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test generic summaries fail with fail=$rc"
  else
    fail "self-test generic summaries passed unexpectedly"
  fi

  echo "=== self-test: duplicate first MCQ options fail ==="
  rc=0
  dataset_eval "$FIXTURES/bad/sports-duplicate.json" "selftest-sports" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test duplicate first MCQ fails with fail=$rc"
  else
    fail "self-test duplicate first MCQ passed unexpectedly"
  fi

  echo "=== self-test: remapped genre fails ==="
  rc=0
  dataset_eval "$FIXTURES/bad/remapped-genre.json" "selftest-remapped" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test remapped genre fails with fail=$rc"
  else
    fail "self-test remapped genre passed unexpectedly"
  fi

  echo "=== self-test: same passage across genres fails ==="
  rc=0
  dataset_eval "$FIXTURES/bad/same-across-genres.json" "selftest-same" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test same passage across genres fails with fail=$rc"
  else
    fail "self-test same passage across genres passed unexpectedly"
  fi

  echo "=== self-test: streamed body with pipefail ==="
  if ! set -o | grep -q "pipefail.*on"; then
    fail "self-test pipefail is off, streamed-body case is meaningless"
  else
    big_body="$(mktemp)"
    head -c 200000 /dev/zero | tr '\0' 'x' > "$big_body"
    echo "marker line with Sign in near the end" >> "$big_body"
    rc=0
    body_has_marker "$big_body" "Sign in" || rc=$?
    if [ "$rc" -eq 0 ]; then
      pass "self-test buffered body finds the marker under pipefail"
    else
      fail "self-test buffered body misses the marker"
    fi
    rc=0
    body_has_marker "$big_body" "no such marker anywhere" || rc=$?
    if [ "$rc" -ge 1 ]; then
      pass "self-test buffered body rejects a missing marker"
    else
      fail "self-test buffered body passed a missing marker"
    fi
    rm -f "$big_body"
  fi

  echo "=== self-test: jar lifetime ==="
  jar_tmp="$(mktemp)"
  printf 'cookie-data' > "$jar_tmp"
  rc=0
  require_jar "$jar_tmp" >/dev/null || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test present jar passes"
  else
    fail "self-test present jar fails"
  fi
  rm -f "$jar_tmp"
  rc=0
  require_jar "$jar_tmp.missing" >/dev/null || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test missing jar fails"
  else
    fail "self-test missing jar passed unexpectedly"
  fi

  echo "=== self-test: trap with no container started ==="
  trap_out="$( ( set -u; TRAP_CID=""; trap 'trap_rc=$?; if [ -n "$TRAP_CID" ]; then echo "remove $TRAP_CID"; fi; exit "$trap_rc"' EXIT; false ) 2>&1 )"
  rc=$?
  if [ "$rc" -eq 1 ] && ! printf '%s' "$trap_out" | grep -q "unbound variable"; then
    pass "self-test empty trap keeps the exit code with no unbound variable"
  else
    fail "self-test empty trap breaks rc=$rc out=$trap_out"
  fi

  echo "=== self-test: wrapped detail merges with seeded rows ==="
  merge_detail="$(mktemp)"
  merge_db="$(mktemp)"
  python3 - "$FIXTURES/live/good.json" "$merge_detail" "$merge_db" <<'PY'
import json, sys
src, detail_path, db_path = sys.argv[1], sys.argv[2], sys.argv[3]
rows = json.load(open(src, encoding="utf-8"))
row = rows[0]
with open(detail_path, "w", encoding="utf-8") as fh:
    json.dump({"article": {k: row[k] for k in ("id", "title", "genre", "passage", "summary", "image_description", "translatedPassage", "translatedSummary")}}, fh)
with open(db_path, "w", encoding="utf-8") as fh:
    dbq = row["questions"]
    json.dump({"mcq": [{"id": q["id"], "question": q["question"], "options": q.get("options", ["A", "B", "C", "D"]), "correctAnswer": q.get("correctAnswer", 0)} for q in dbq["mcq"]], "sa": [{"id": q["id"], "question": q["question"]} for q in dbq["sa"]], "la": [{"id": q["id"], "question": q["question"]} for q in dbq["la"]], "words": row["words"]}, fh)
PY
  rc=0
  merge_live_row "$merge_detail" "$merge_db" || rc=$?
  if [ "$rc" -eq 0 ] && python3 - "$merge_detail" <<'PY'
import json, sys
row = json.load(open(sys.argv[1], encoding="utf-8"))[0]
assert len(row["passage"].split()) >= 150, "short passage"
assert len(row["questions"]["mcq"]) == 5, "mcq"
assert len(row["questions"]["sa"]) == 2, "sa"
assert len(row["questions"]["la"]) == 1, "la"
assert row["words"][0]["definition"]["en"], "word shape"
PY
  then
    rc=0
    dataset_eval "$merge_detail" "selftest-live-single" single || rc=$?
    if [ "$rc" -eq 0 ]; then
      pass "self-test wrapped detail merges with seeded rows"
    else
      fail "self-test merged single row fails dataset eval with fail=$rc"
    fi
  else
    fail "self-test wrapped detail merge fails"
  fi
  rm -f "$merge_detail" "$merge_db"

  echo "=== self-test: stable counts across two runs pass ==="
  rc=0
  counts_compare "$counts_same1" "$counts_same2" "selftest-counts-same" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test stable counts pass"
  else
    fail "self-test stable counts fail with fail=$rc"
  fi

  echo "=== self-test: changed counts across runs fail ==="
  rc=0
  counts_compare "$counts_same1" "$counts_changed" "selftest-counts-changed" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test changed counts fail with fail=$rc"
  else
    fail "self-test changed counts passed unexpectedly"
  fi

  echo "=== self-test: setup failure exits nonzero with no pass counts ==="
  rc=0
  stubdir="$(mktemp -d)"
  printf '#!/bin/sh\nexit 1\n' > "$stubdir/docker"
  chmod +x "$stubdir/docker"
  PATH="$stubdir:$PATH" bash "$0" > "$stubdir/out.log" 2>&1 || rc=$?
  if [ "$rc" -ne 0 ] \
    && grep -q "seed_fail=[1-9]" "$stubdir/out.log" \
    && ! grep -q "seed_pass=[1-9]" "$stubdir/out.log" \
    && grep -q "seed_runs_reached=0\|seed_live_skipped=1" "$stubdir/out.log"; then
    pass "self-test setup failure exits $rc with seed_fail and no pass counts"
  else
    fail "self-test setup failure exited $rc without the nonzero fail contract"
  fi
  rm -rf "$stubdir"

  echo "=== self-test: valid counts pass validation ==="
  rc=0
  counts_validate "$FIXTURES/counts/run_valid.json" "selftest-counts-valid" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test valid counts pass"
  else
    fail "self-test valid counts fail with fail=$rc"
  fi

  echo "=== self-test: empty counts fail validation ==="
  rc=0
  counts_validate "$FIXTURES/counts/run_empty.json" "selftest-counts-empty" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test empty counts fail with fail=$rc"
  else
    fail "self-test empty counts passed unexpectedly"
  fi

  echo "=== self-test: missing keys fail validation ==="
  rc=0
  counts_validate "$FIXTURES/counts/run_missing.json" "selftest-counts-missing" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test missing keys fail with fail=$rc"
  else
    fail "self-test missing keys passed unexpectedly"
  fi

  echo "=== self-test: non-integer counts fail validation ==="
  rc=0
  counts_validate "$FIXTURES/counts/run_string.json" "selftest-counts-string" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test non-integer counts fail with fail=$rc"
  else
    fail "self-test non-integer counts passed unexpectedly"
  fi

  echo "=== self-test: live question arrays pass ==="
  rc=0
  api_arrays "$api_mcq" "$api_sa" "$api_laq" "selftest-api" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test live question arrays pass"
  else
    fail "self-test live question arrays fail with fail=$rc"
  fi

  echo "=== self-test: empty question arrays fail ==="
  rc=0
  api_arrays "$api_mcq_empty" "$api_sa_empty" "$api_laq_empty" "selftest-api-empty" || rc=$?
  if [ "$rc" -ge 1 ]; then
    pass "self-test empty question arrays fail with fail=$rc"
  else
    fail "self-test empty question arrays passed unexpectedly"
  fi

  echo "=== self-test: SQL projections select only existing columns ==="
  rc=0
  sql_projection_check "$0" "selftest-sql-columns" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "self-test SQL projections select existing columns"
  else
    fail "self-test SQL projections select missing columns with fail=$rc"
  fi
}

run_live() {
  local static_rc=0
  local data_rc=0

  echo "=== seed live: loopback port preflight ==="
  if ss -ltn | grep -q ":${PORT} "; then
    echo "seed_port_busy=1 port=${PORT} result=fail"
    echo "seed_setup_error=1 reason=port_busy port=${PORT}"
    return 2
  fi
  echo "seed_port_free=1 port=${PORT} result=pass"

  if [ ! -f "$DEMO_SEED" ]; then
    echo "seed_setup_error=1 reason=demo_seed_missing file=$DEMO_SEED"
    return 2
  fi

  echo "=== seed live: static source observations ==="
  static_rc=0
  seed_verdict "$DEMO_SEED" "seed-static" || static_rc=$?
  if [ "$static_rc" -ne 0 ]; then
    fail "static seed holds no article content step with fail=$static_rc"
  else
    pass "static seed holds the article content step"
  fi

  echo "=== seed live: current dataset observations ==="
  data_rc=0
  # Dump the real seeded rows from the isolated database. The python
  # parser then computes every label from those rows: an empty table, a
  # short passage, or a missing translation fails here on a real defect.
  live_json="$(mktemp)"
  dump_rc=0
  dump_live_dataset "$live_json" || dump_rc=$?
  if [ "$dump_rc" -eq 2 ]; then
    rm -f "$live_json"
    if [ "$static_rc" -ne 0 ]; then
      echo "seed_db_unavailable_during_red=1 result=info"
      fail "static seed holds no article content step with fail=$static_rc"
    else
      echo "seed_setup_error=1 reason=db_unreachable db=$DB_NAME"
      rm -f "$live_json"
      return 2
    fi
    data_rc=1
  else
    dataset_eval "$live_json" "seed-current-data" || data_rc=$?
    rm -f "$live_json"
    if [ "$data_rc" -ne 0 ]; then
      fail "current dataset holds no seeded article content with fail=$data_rc"
    else
      pass "current dataset holds the seeded article content"
    fi
  fi

  if [ "$static_rc" -ne 0 ] || [ "$data_rc" -ne 0 ]; then
    echo "seed_live_skipped=1 reason=static_content_missing seed_runs_attempted=0"
    echo "seed_run1_exit=-1 seed_run2_exit=-1 articles_run1=0 articles_run2=0 users_run1=0 users_run2=0 questions_run1=0 questions_run2=0 demo_logins_checked=8 demo_logins_ok=0"
    fail "seed acceptance misses article content, translations, or questions"
    return 1
  fi

  echo "=== seed live: image and database presence ==="
  if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
    echo "seed_setup_error=1 reason=image_missing image=$IMAGE"
    return 2
  fi
  if ! db_reachable >/dev/null 2>&1; then
    echo "seed_setup_error=1 reason=db_unreachable db=$DB_NAME"
    return 2
  fi
  echo "seed_infra_present=1 image=$IMAGE db=$DB_NAME result=pass"

  echo "=== seed live: two isolated seed runs ==="
  local run1=1 run2=1
  counts1="$(mktemp)"
  counts2="$(mktemp)"
  set +e
  DATABASE_URL="$DB_URL" /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage db:seed:demo' >/tmp/seed-run1.log 2>&1
  run1=$?
  snap1_rc=0
  counts_snapshot "$counts1" >/dev/null 2>&1 || snap1_rc=$?
  DATABASE_URL="$DB_URL" /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage db:seed:demo' >/tmp/seed-run2.log 2>&1
  run2=$?
  snap2_rc=0
  counts_snapshot "$counts2" >/dev/null 2>&1 || snap2_rc=$?
  set -e
  echo "seed_run1_exit=$run1 seed_run2_exit=$run2 seed_runs_attempted=2"
  if [ "$run1" -eq 0 ] && [ "$run2" -eq 0 ]; then
    pass "two seed runs exit 0"
    reached_seeds=1
  else
    fail "seed runs exit run1=$run1 run2=$run2"
    rm -f "$counts1" "$counts2"
    return 1
  fi

  echo "=== seed live: row counts after each seed run ==="
  if [ "$snap1_rc" -ne 0 ] || [ "$snap2_rc" -ne 0 ]; then
    rm -f "$counts1" "$counts2"
    echo "seed_setup_error=1 reason=counts_unavailable db=$DB_NAME"
    return 2
  fi
  cmp_rc=0
  val_rc=0
  counts_validate "$counts1" "seed-live-counts-run1" || val_rc=$?
  counts_validate "$counts2" "seed-live-counts-run2" || val_rc=$?
  if [ "$val_rc" -ne 0 ]; then
    rm -f "$counts1" "$counts2"
    fail "seed count snapshot invalid with fail=$val_rc"
    return 1
  fi
  pass "seed count snapshots hold every integer count"
  counts_compare "$counts1" "$counts2" "seed-live-counts" || cmp_rc=$?
  articles_total=$(python3 - "$counts2" <<'PY' 2>/dev/null || echo "-1"
import json, sys
print(json.load(open(sys.argv[1], encoding="utf-8")).get("articles", -1))
PY
)
  rm -f "$counts1" "$counts2"
  echo "seed_articles_total=$articles_total"
  if [ "$cmp_rc" -ne 0 ]; then
    fail "repeat seed run changed row counts with fail=$cmp_rc"
    return 1
  fi
  if [ "$articles_total" -ne 25 ]; then
    fail "seeded article total is $articles_total, expected 25"
    return 1
  fi
  pass "repeat seed runs keep identical row counts"

  echo "=== seed live: dataset after both seed runs ==="
  post_json="$(mktemp)"
  post_rc=0
  dump_live_dataset "$post_json" || post_rc=$?
  if [ "$post_rc" -eq 2 ]; then
    rm -f "$post_json"
    echo "seed_setup_error=1 reason=postrun_db_unavailable db=$DB_NAME"
    return 2
  fi
  dataset_eval "$post_json" "seed-postrun-data" || post_rc=$?
  rm -f "$post_json"
  if [ "$post_rc" -ne 0 ]; then
    fail "post-run dataset misses the acceptance shape with fail=$post_rc"
    return 1
  fi
  pass "all 25 seeded rows verify after both runs"

  echo "=== seed live: server lifecycle on loopback ${PORT} ==="
  local rc=1
  CID=""
  cleanup() {
    rc=$?
    if [ -n "$CID" ]; then
      docker rm -f "$CID" >/dev/null 2>&1 || rc=1
    fi
    if [ "$rc" -ne 0 ]; then
      echo "seed_cleanup_fail=1 result=fail"
    fi
    exit "$rc"
  }
  trap cleanup EXIT
  if ss -ltn | grep -q ":${PORT} "; then
    echo "seed_setup_error=1 reason=port_busy port=${PORT}"
    return 2
  fi
  CID=$(docker run -d -p "127.0.0.1:${PORT}:8080" -e "DATABASE_URL=${DB_URL}" "$IMAGE")
  if [ -z "$CID" ]; then
    echo "seed_setup_error=1 reason=container_start_failed"
    return 2
  fi
  if [ "$(docker inspect -f '{{.State.Running}}' "$CID")" != "true" ]; then
    echo "seed_setup_error=1 reason=container_not_running cid=$CID"
    return 2
  fi
  echo "seed_container_id=$CID seed_container_running=1 result=pass"
  local code="000"
  local i
  for i in $(seq 1 30); do
    code=$(curl -sL -o /dev/null -w "%{http_code}" "http://127.0.0.1:${PORT}/en/auth/signin" || true)
    if [ "$code" = "200" ]; then
      break
    fi
    sleep 2
  done
  if [ "$code" != "200" ]; then
    echo "seed_server_http=$code result=fail"
    fail "server never answers 200 on port ${PORT}"
    return 1
  fi
  # Buffer the streamed sign-in page into a file before grep. A piped
  # `curl | grep -q` under pipefail fails with curl exit 23 when grep
  # closes the pipe at the first match of the large page.
  signin_body="$(mktemp)"
  signin_curl_rc=0
  curl -sL -o "$signin_body" "http://127.0.0.1:${PORT}/en/auth/signin" || signin_curl_rc=$?
  if [ "$signin_curl_rc" -ne 0 ] || ! body_has_marker "$signin_body" "Sign in"; then
    rm -f "$signin_body"
    echo "seed_server_marker=0 result=fail"
    fail "server body holds no sign-in marker"
    return 1
  fi
  rm -f "$signin_body"
  echo "seed_server_http=200 seed_server_marker=1 result=pass"

  echo "=== seed live: eight demo logins with a cookie jar ==="
  local jar ok=0 total=0 user
  jar="$(mktemp)"
  for user in demo-student-a1 demo-student-a2 demo-student-b1 demo-student-b2 demo-student-c1 demo-student-c2 demo-teacher demo-admin; do
    total=$((total + 1))
    # Buffer the status code before comparing. A piped `curl | grep -q`
    # under pipefail can fail with curl exit 23 on a large body.
    http_code="$(curl -sL -o /dev/null -w "%{http_code}" --cookie-jar "$jar" --cookie "$jar" -X POST "http://127.0.0.1:${PORT}/api/auth/login" -H 'Content-Type: application/json' --data "{\"username\":\"$user\",\"password\":\"demo123\"}" || true)"
    if [ "$http_code" = "200" ]; then
      ok=$((ok + 1))
    fi
    echo "seed_login_user=$user seed_login_http=$http_code"
  done
  echo "demo_logins_checked=$total demo_logins_ok=$ok"
  if [ "$total" -eq 8 ] && [ "$ok" -eq 8 ]; then
    pass "all eight demo logins return 200"
  else
    fail "demo logins miss checked=8 ok=8"
    return 1
  fi

  echo "=== seed live: article and question endpoints ==="
  # An independent cookie jar logs in as demo-student-b1 again, so the
  # article and question flow never depends on the last login-loop jar.
  local b1_jar b1_http
  b1_jar="$(mktemp)"
  b1_http="$(curl -sL -o /dev/null -w "%{http_code}" --cookie-jar "$b1_jar" --cookie "$b1_jar" -X POST "http://127.0.0.1:${PORT}/api/auth/login" -H 'Content-Type: application/json' --data '{"username":"demo-student-b1","password":"demo123"}' || true)"
  echo "seed_b1_login_http=$b1_http"
  rm -f "$jar"
  if [ "$b1_http" != "200" ]; then
    rm -f "$b1_jar"
    fail "demo-student-b1 login misses HTTP 200"
    return 1
  fi
  if ! require_jar "$b1_jar"; then
    rm -f "$b1_jar"
    fail "cookie jar missing before endpoint checks"
    return 1
  fi
  local detail http_detail list_json list_http article_id mcq_body saq_body laq_body mcq saq laq
  # Resolve a real seeded article id from the list endpoint. The demo
  # placeholder id is not a row in the seeded database.
  list_json="$(mktemp)"
  list_http=$(curl -sL -o "$list_json" -w "%{http_code}" --cookie "$b1_jar" "http://127.0.0.1:${PORT}/api/v1/articles" || true)
  echo "seed_list_http=$list_http"
  article_id="$(python3 - "$list_json" <<'PY' 2>/dev/null || true
import json, sys
try:
    rows = json.load(open(sys.argv[1], encoding="utf-8"))
except Exception:
    sys.exit(1)
items = []
if isinstance(rows, list):
    items = rows
elif isinstance(rows, dict):
    for value in rows.values():
        if isinstance(value, list):
            items = value
            break
for row in items:
    if isinstance(row, dict) and isinstance(row.get("id"), str) and row["id"]:
        print(row["id"])
        break
PY
)"
  rm -f "$list_json"
  if [ -z "$article_id" ]; then
    echo "seed_article_id_missing=1 result=fail"
    rm -f "$b1_jar"
    fail "no seeded article id from the list endpoint"
    return 1
  fi
  echo "seed_article_id=$article_id"
  detail="$(mktemp)"
  mcq_body="$(mktemp)"
  saq_body="$(mktemp)"
  laq_body="$(mktemp)"
  http_detail=$(curl -sL -o "$detail" -w "%{http_code}" --cookie "$b1_jar" "http://127.0.0.1:${PORT}/api/v1/articles/$article_id" || true)
  mcq=$(curl -sL -o "$mcq_body" -w "%{http_code}" --cookie "$b1_jar" "http://127.0.0.1:${PORT}/api/v1/articles/$article_id/questions/mcq" || true)
  saq=$(curl -sL -o "$saq_body" -w "%{http_code}" --cookie "$b1_jar" "http://127.0.0.1:${PORT}/api/v1/articles/$article_id/questions/sa" || true)
  laq=$(curl -sL -o "$laq_body" -w "%{http_code}" --cookie "$b1_jar" "http://127.0.0.1:${PORT}/api/v1/articles/$article_id/questions/laq" || true)
  # The jar has served its last cookie request. Remove it only now.
  rm -f "$b1_jar"
  echo "seed_detail_http=$http_detail seed_mcq_http=$mcq seed_sa_http=$saq seed_laq_http=$laq"
  api_rc=0
  api_arrays "$mcq_body" "$saq_body" "$laq_body" "seed-live-api" || api_rc=$?
  rm -f "$mcq_body" "$saq_body" "$laq_body"
  if [ "$api_rc" -ne 0 ]; then
    rm -f "$detail"
    fail "question endpoint arrays miss content with fail=$api_rc"
    return 1
  fi
  pass "question endpoint arrays hold questions"
  if [ "$http_detail" != "200" ]; then
    rm -f "$detail"
    fail "article detail misses HTTP 200"
    return 1
  fi
  # The detail endpoint returns one article object. Normalize it to the
  # one-row dataset the python assertions parse.
  # The detail endpoint returns one article object, possibly wrapped as
  # { article: {...} }, with content fields but no question or word rows.
  # Merge the real detail content with the real seeded question and word
  # rows for this article from the isolated database (read-only), then
  # parse the merged row with the same python assertions.
  data_rc=0
  live_db_json="$(mktemp)"
  if ! docker exec -i reading-review-pg psql -U postgres -d "$DB_NAME" -tA -c "select json_build_object('mcq', (select coalesce(json_agg(json_build_object('id', q.id, 'question', q.question, 'options', q.options, 'correctAnswer', q.correct_answer)), '[]'::json) from multiple_choice_questions q where q.article_id = '$article_id'), 'sa', (select coalesce(json_agg(json_build_object('id', q.id, 'question', q.question)), '[]'::json) from short_answer_questions q where q.article_id = '$article_id'), 'la', (select coalesce(json_agg(json_build_object('id', q.id, 'question', q.question)), '[]'::json) from long_answer_questions q where q.article_id = '$article_id'), 'words', (select a.words from articles a where a.id = '$article_id'));" 2>/dev/null > "$live_db_json"; then
    rm -f "$detail" "$live_db_json"
    echo "seed_setup_error=1 reason=live_db_unreachable db=$DB_NAME"
    return 2
  fi
  if ! merge_live_row "$detail" "$live_db_json"; then
    rm -f "$detail" "$live_db_json"
    fail "live article content is not JSON"
    return 1
  fi
  rm -f "$live_db_json"
  dataset_eval "$detail" "seed-live-data" single || data_rc=$?
  rm -f "$detail"
  if [ "$data_rc" -ne 0 ]; then
    fail "live article content misses the acceptance shape with fail=$data_rc"
    return 1
  fi
  if [ "$mcq" = "200" ] && [ "$saq" = "200" ] && [ "$laq" = "200" ]; then
    pass "article detail and question endpoints answer with content"
  else
    fail "question endpoints miss HTTP 200"
    return 1
  fi
}

if [ "${1:-}" = "--self-test" ]; then
  run_self_test
else
  live_rc=0
  run_live || live_rc=$?
  if [ "$live_rc" -ne 0 ] && [ "$FAILED" -eq 0 ]; then
    fail "live run ended with code $live_rc"
  fi
fi

total=$((PASS_COUNT + FAIL_COUNT))
if [ "${reached_seeds:-1}" -eq 1 ]; then
  echo "=== Total: $total checks (PASS=$PASS_COUNT, FAIL=$FAIL_COUNT) ==="
  echo "seed_checks_total=$total seed_pass=$PASS_COUNT seed_fail=$FAIL_COUNT"
else
  echo "seed_live_skipped=1 reason=setup_before_seeds"
  echo "=== Total: $FAIL_COUNT checks (PASS=0, FAIL=$FAIL_COUNT) ==="
  echo "seed_checks_total=$FAIL_COUNT seed_pass=0 seed_fail=$FAIL_COUNT seed_runs_reached=0"
fi
exit "$FAILED"
