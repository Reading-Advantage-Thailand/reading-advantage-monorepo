#!/usr/bin/env bash
# P9.5 rollback sequence (test-strategy.md 9c.12, corrected). Usage: rollback.sh <candidate> <switch commit>
C="$1"; SWITCH="$2"
PNPM="corepack pnpm@11.8.0"
cd "$C" || exit 97
git checkout -q -B ts9-rollback-scratch
echo "ROLLBACK_COMMIT=$SWITCH"
git revert --no-edit "$SWITCH" >/dev/null 2>&1 || { echo "REVERT_EXIT=$?"; exit 1; }
python3 - <<'PY'
import json, pathlib, re
w=pathlib.Path('pnpm-workspace.yaml'); t=w.read_text()
t=t.replace('  typescript: 7.0.2','  typescript: 5.9.3',1)
w.write_text(t)
p=pathlib.Path('package.json'); t=p.read_text()
t=t.replace('"typescript": "7.0.2",\n    "oxc-parser": "0.148.0"','"typescript": "^5.8.3"')
p.write_text(t)
PY
TS_VALUE="$(python3 -c "
import re
text=open('pnpm-workspace.yaml').read()
m=re.search(r'^  typescript: (\S+)', text, re.M)
print(m.group(1) if m else 'missing')
")"
ROOT_VALUE="$(node -p "require('./package.json').devDependencies.typescript")"
echo "PIN_RESTORE_TS=$TS_VALUE"
echo "PIN_RESTORE_ROOT=$ROOT_VALUE"
$PNPM install --no-frozen-lockfile > /tmp/p9-rollback-lock.log 2>&1
LOCK_RC=$?
echo "LOCK_REGENERATE_EXIT=$LOCK_RC"
$PNPM install --frozen-lockfile --offline > /tmp/p9-rollback-frozen.log 2>&1
FROZEN_RC=$?
echo "FROZEN_EXIT=$FROZEN_RC"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
echo "RESOLVED_typescript=$(node -p "require(require.resolve('typescript/package.json',{paths:['$C/apps/accounts']})).version")"
cd "$C/apps/accounts" || exit 97
$PNPM run check-types > /tmp/p9-rollback-app.log 2>&1
APP_RC=$?
echo "APP_GATE_EXIT=$APP_RC"
cd "$C" || exit 97
[ "$LOCK_RC" -eq 0 ] && [ "$FROZEN_RC" -eq 0 ] && [ "$APP_RC" -eq 0 ]
