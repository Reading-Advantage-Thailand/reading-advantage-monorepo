#!/usr/bin/env bash
# XP client-contract check for Phase P3.
# Scans EVERY controller for destructured or read client fields
# xp, totalScore and correctAnswers and requires each remaining field
# to be listed as accepted raw evidence in xp-surface.md.
set -uo pipefail

if [ -d "measure/archive/reading_standard_base_20261126" ]; then
  TRACK="measure/archive/reading_standard_base_20261126"
else
  TRACK="measure/tracks/reading_standard_base_20261126"
fi
SURFACE="$TRACK/xp-surface.md"
CTRL_DIR="apps/reading-advantage/server/controllers"

self_test() {
  local tmp; tmp="$(mktemp -d)"
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'" EXIT
  local cases=0 failed=0
  pass() { cases=$((cases+1)); echo "SELFTEST PASS: $1"; }
  fail() { cases=$((cases+1)); failed=$((failed+1)); echo "SELFTEST FAIL: $1"; }

  mkdir -p "$tmp/ctrl"
  cat > "$tmp/ctrl/good-controller.ts" <<'EOF'
export async function completeGame(req: unknown) {
  const body = await (req as { json(): Promise<unknown> }).json() as { correctAnswers: number };
  const { correctAnswers } = body;
  void correctAnswers;
}
EOF
  cat > "$tmp/ctrl/bad-controller.ts" <<'EOF'
export async function completeGame(req: unknown) {
  const body = await (req as { json(): Promise<unknown> }).json() as { xp: number };
  const { xp } = body;
  void xp;
}
EOF
  cat > "$tmp/xp-surface.md" <<'EOF'
| path | controller | browser field | test file | test name |
| --- | --- | --- | --- | --- |
| good-controller.ts | good-controller.ts | correctAnswers | t.test.ts | good case |
EOF
  if bash "$0" "$tmp/ctrl" "$tmp/xp-surface.md" >/dev/null 2>&1; then
    fail "negative fixture must fail (xp not listed)"
  else
    pass "negative fixture fails on unlisted xp"
  fi
  cat > "$tmp/xp-surface.md" <<'EOF'
| path | controller | browser field | test file | test name |
| --- | --- | --- | --- | --- |
| good-controller.ts | good-controller.ts | correctAnswers | t.test.ts | good case |
| bad-controller.ts | bad-controller.ts | xp | t.test.ts | bad case listed |
EOF
  if bash "$0" "$tmp/ctrl" "$tmp/xp-surface.md" >/dev/null 2>&1; then
    pass "positive fixture passes when xp is listed"
  else
    fail "positive fixture must pass when xp is listed"
  fi
  cat > "$tmp/ctrl/body-controller.ts" <<'EOF'
export async function save(req: unknown) {
  const body = await (req as { json(): Promise<unknown> }).json() as { totalScore: number };
  const n = (body as { totalScore: number }).totalScore;
  void n;
}
EOF
  cat > "$tmp/xp-surface2.md" <<'EOF'
| path | controller | browser field | test file | test name |
| --- | --- | --- | --- | --- |
| body-controller.ts | body-controller.ts | totalScore | t.test.ts | body case |
EOF
  if bash "$0" "$tmp/ctrl/body-controller.ts" "$tmp/xp-surface2.md" >/dev/null 2>&1; then
    pass "body.totalScore listed passes"
  else
    fail "body.totalScore listed must pass"
  fi
  mkdir -p "$tmp/empty"
  if bash "$0" "$tmp/empty" "$tmp/xp-surface.md" >/dev/null 2>&1; then
    fail "empty controller scope must fail"
  else
    pass "empty controller scope fails"
  fi
  echo "selftest_cases=$cases selftest_failed=$failed"
  [ "$failed" -eq 0 ]
}

if [ "${1:-}" = "--self-test" ]; then
  self_test
  exit $?
fi

CTRL_ARG="${1:-$CTRL_DIR}"
SURFACE_ARG="${2:-$SURFACE}"

if [ ! -f "$SURFACE_ARG" ]; then
  echo "xp_client_contract_missing_surface=1"
  exit 1
fi

# Build allowed map: controller basename -> browser-field cell (lowercased match is exact field).
violations=0
checked=0
listed=0
# Collect controller files: either a directory or a single file.
if [ -d "$CTRL_ARG" ]; then
  files=( "$CTRL_ARG"/*-controller.ts )
else
  files=( "$CTRL_ARG" )
fi

# An empty scope proves nothing: fail instead of passing vacuously.
matched=0
for f in "${files[@]}"; do
  [ -f "$f" ] && matched=$((matched+1))
done
if [ "$matched" -eq 0 ]; then
  echo "controllers_checked=0 client_reads_checked=0 allowed_listed=0 violations=0 client_contract_empty_scope=1"
  exit 1
fi

for f in "${files[@]}"; do
  [ -f "$f" ] || continue
  base="$(basename "$f")"
  # Allowed raw-evidence cell for this controller (may be empty).
  allowed="$(awk -F'|' -v b="$base" 'NR>1 { gsub(/^[ \t]+|[ \t]+$/, "", $2); gsub(/^[ \t]+|[ \t]+$/, "", $3); gsub(/^[ \t]+|[ \t]+$/, "", $4); if ($3==b || $2==b) print $4 }' "$SURFACE_ARG" | head -1)"
  # Scan for client-read patterns of the three fields. Destructuring may span
  # lines, so join the file before matching `} = body` blocks.
  one_line="$(tr '\n' ' ' < "$f")"
  for field in xp totalScore correctAnswers; do
    hit=""
    if echo "$one_line" | grep -Eq "\{[^}]*\b$field\b[^}]*\} = (body|await)"; then
      hit="$(grep -nE "\b$field\b" "$f" | head -1)"
    elif grep -Eq "body\.$field" "$f"; then
      hit="$(grep -nE "body\.$field" "$f" | head -1)"
    elif echo "$one_line" | grep -Eq "\b$field\b[[:space:]]*:[[:space:]]*z\."; then
      hit="$(grep -nE "\b$field\b" "$f" | head -1)"
    fi
    [ -n "$hit" ] || continue
    checked=$((checked+1))
    line_no="${hit%%:*}"
    line_text="${hit#*:}"
    # A field is accepted only when the xp-surface browser cell names it.
    if echo "$allowed" | grep -Eq "(^|[^A-Za-z])$field([^A-Za-z]|$)"; then
      listed=$((listed+1))
    else
      echo "VIOLATION: $base:$line_no reads client field '$field' not listed as accepted raw evidence"
      echo "  line: $(echo "$line_text" | head -c 160)"
      violations=$((violations+1))
    fi
  done
done

echo "controllers_checked=$(ls "$CTRL_ARG"/*-controller.ts 2>/dev/null | wc -l | tr -d ' ') client_reads_checked=$checked allowed_listed=$listed violations=$violations"
[ "$violations" -eq 0 ]
