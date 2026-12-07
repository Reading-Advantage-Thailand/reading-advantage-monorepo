#!/usr/bin/env bash
# Primary parser declaration and lock importer check (test-strategy.md 9c.6). Usage: primary-decl.sh <tree>
TREE="$1"
cd "$TREE" || exit 97
node - <<'NODE'
const fs = require("node:fs");
const m = JSON.parse(fs.readFileSync("apps/primary-advantage/package.json", "utf8"));
const deps = m.dependencies || {};
const dev = m.devDependencies || {};
const ok = deps["oxc-parser"] === "0.148.0" && !(("oxc-parser") in dev);
console.log(`PRIMARY_OXC=${ok ? 1 : 0}`);
NODE
python3 - <<'PY'
import re
text = open("pnpm-lock.yaml", encoding="utf-8").read()
lines = text.splitlines()
inside = False
block = []
for line in lines:
    if line == "  apps/primary-advantage:":
        inside = True
        continue
    if inside:
        if line and not line.startswith("    "):
            break
        block.append(line)
block = "\n".join(block)
match = re.search(r"^      oxc-parser:\n        specifier: ([^\n]+)\n        version: ([^\n]+)$", block, re.M)
print(f"LOCK_IMPORTER={1 if match and match.group(1) == '0.148.0' and match.group(2) == '0.148.0' else 0}")
PY
