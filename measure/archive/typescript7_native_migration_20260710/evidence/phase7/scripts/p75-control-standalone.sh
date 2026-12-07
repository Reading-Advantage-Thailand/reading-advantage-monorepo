set -eu
ROOT=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/apps/primary-advantage/.next/standalone
APP="$ROOT/apps/primary-advantage"
SERVER="$APP/.next/server"
if [ -f "$APP/server.js" ]; then echo CONTROL_STANDALONE_SERVER_JS=1; else echo CONTROL_STANDALONE_SERVER_JS=0; fi
STANDALONE_ROOT="$ROOT" node - "$APP/server.js" <<'NODE'
const { createRequire } = require('node:module');
const path = require('node:path');
const entry = process.argv[2];
const req = createRequire(entry);
let file = '';
let version = 'none';
try { file = req.resolve('typescript/package.json'); version = req('typescript/package.json').version; } catch {}
console.log(`CONTROL_STANDALONE_TYPESCRIPT_PKG=${file ? 1 : 0}`);
console.log(`CONTROL_STANDALONE_TYPESCRIPT_VERSION=${version}`);
const fs = require('node:fs');
const root = process.env.STANDALONE_ROOT;
console.log(`CONTROL_STANDALONE_OXC_PKG=${fs.existsSync(path.join(root, 'node_modules/oxc-parser')) ? 1 : 0}`);
NODE
count=$(grep -RIl 'typescript' "$SERVER" 2>/dev/null | wc -l | tr -d ' ')
echo "CONTROL_STANDALONE_SERVER_REFS_TYPESCRIPT=$count"
