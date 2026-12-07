#!/usr/bin/env bash
# P7.2-install job body (test-strategy.md 7b.3, rule R10). Usage: manifest-install-pinned.sh <candidate dir>
# Step 1: the first install (--no-frozen-lockfile, offline). pnpm rewrites the importer entries of apps/storytime and also dedupes
#         @napi-rs/wasm-runtime 1.1.6 to 1.2.6 (it removes a package key). Rule R10 allows importer entries only.
# Step 2: the script restores the lock of HEAD and keeps only the two importer entries that step 1 wrote (oxc-parser and unrs-resolver).
# Step 3: the frozen replay proves that the narrowed lock is complete. The exit code is the frozen replay exit code.
CAND="$1"
PNPM="corepack pnpm@11.8.0"
ARCH="--config.supportedArchitectures.os=linux --config.supportedArchitectures.cpu=x64 --config.supportedArchitectures.libc=glibc"
cd "$CAND" || exit 1
export CI=1
timeout 1700 $PNPM install --no-frozen-lockfile --offline $ARCH 2>&1 | grep -v "^Progress"
echo "FIRST_EXIT=${PIPESTATUS[0]}"
echo "FIRST_LOCK_DIFF_LINES=$(git diff --numstat pnpm-lock.yaml | cut -f1,2 | tr '\t' '+')"
git checkout -- pnpm-lock.yaml
python3 -I - <<'PY'
import re
p = "pnpm-lock.yaml"
s = open(p).read()
start = s.index("\n  apps/storytime:\n")
end = s.index("\n  apps/", start + 5)
block = s[start:end]
oxc = "      oxc-parser:\n        specifier: 0.148.0\n        version: 0.148.0\n"
unrs = "      unrs-resolver:\n        specifier: 1.12.2\n        version: 1.12.2\n"
assert "oxc-parser" not in block and "unrs-resolver" not in block
block = block.replace("      tailwindcss:\n        specifier: 'catalog:'", oxc + "      tailwindcss:\n        specifier: 'catalog:'", 1)
block = block.replace("      vitest:\n        specifier: 4.1.8", unrs + "      vitest:\n        specifier: 4.1.8", 1)
assert "oxc-parser" in block and "unrs-resolver" in block
open(p, "w").write(s[:start] + block + s[end:])
PY
echo "LOCK_DIFF_LINES=$(git diff --numstat pnpm-lock.yaml | cut -f1,2 | tr '\t' '+')"
timeout 1700 $PNPM install --frozen-lockfile $ARCH 2>&1 | grep -v "^Progress"
FROZEN=${PIPESTATUS[0]}
echo "FROZEN_EXIT=$FROZEN"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
exit "$FROZEN"
