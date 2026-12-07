#!/usr/bin/env bash
# P7 lint job body (test-strategy.md 7c.6). Usage: lint-app.sh <tree> <app folder name> <file under the app>...
# The job lints with --no-ignore: the eslint config of the app ignores tests and scripts, and an ignored file would give no result.
TREE="$1"
APP="$2"
shift 2
cd "$TREE/apps/$APP" || exit 97
export CI=1
OUT="$(timeout 300 corepack pnpm@11.8.0 exec eslint --no-ignore --format json "$@" 2>&1)"
RC=$?
printf '%s\n' "$OUT" | python3 -I -c "
import json, sys
text = sys.stdin.read()
try:
    data = json.loads(text[text.index('['):])
except ValueError:
    print('LINT_ERRORS=unparsed'); print(text[:500]); sys.exit(1)
errors = sum(f['errorCount'] for f in data)
print('LINT_FILES=%d' % len(data))
print('LINT_ERRORS=%d' % errors)
print('LINT_WARNINGS=%d' % sum(f['warningCount'] for f in data))
for f in data:
    for m in f['messages']:
        print('LINT_FINDING=%s:%s:%s' % (m.get('ruleId'), m.get('line'), m['message'][:100]))
sys.exit(1 if errors else 0)
"
LRC=$?
echo "ESLINT_EXIT=$RC"
exit "$LRC"
