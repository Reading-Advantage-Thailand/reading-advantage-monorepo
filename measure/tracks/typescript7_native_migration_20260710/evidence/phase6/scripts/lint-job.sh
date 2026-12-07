#!/usr/bin/env bash
# <n>-lint job body (test-strategy.md 7b.6). Usage: lint-job.sh <package dir> <json output path> <file>...
# It runs eslint --format json on the edited files, writes the pure JSON report to the output path,
# and prints ESLINT_EXIT= and LINT_ERRORS= (the count of error-severity messages). The job exit code is 0
# when eslint produced a report (the findings are compared by rule and line, not by this exit code).
PKG="$1"
OUT="$2"
shift 2
cd "$PKG" || exit 97
export CI=1
timeout 300 corepack pnpm@11.8.0 exec eslint --format json -o "$OUT" "$@" > /dev/null 2>&1
RC=$?
echo "ESLINT_EXIT=$RC"
if [ -s "$OUT" ]; then
  echo "LINT_ERRORS=$(node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(d.reduce((n,f)=>n+f.errorCount,0))' "$OUT")"
  exit 0
fi
echo "LINT_ERRORS=unknown"
exit 1
