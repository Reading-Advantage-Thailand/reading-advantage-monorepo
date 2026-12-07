#!/usr/bin/env bash
# Manifest-task install job body (test-strategy.md 7b.3, rule R10). Usage: manifest-install-importer-only.sh <candidate dir> <app dir> <dependency>=<version>...
# Step 1: the first install (--no-frozen-lockfile, offline). pnpm may also change package keys (a dedupe), which R10 forbids.
# Step 2: restore the lock of HEAD and keep only the importer entries of the declared devDependencies, inserted in key order.
# Step 3: the frozen replay proves that the narrowed lock is complete. The exit code is the frozen replay exit code.
CAND="$1"
APP="$2"
shift 2
PNPM="corepack pnpm@11.8.0"
ARCH="--config.supportedArchitectures.os=linux --config.supportedArchitectures.cpu=x64 --config.supportedArchitectures.libc=glibc"
cd "$CAND" || exit 1
export CI=1
timeout 1700 $PNPM install --no-frozen-lockfile --offline $ARCH 2>&1 | grep -v "^Progress"
echo "FIRST_EXIT=${PIPESTATUS[0]}"
echo "FIRST_LOCK_DIFF_LINES=$(git diff --numstat pnpm-lock.yaml | cut -f1,2 | tr '\t' '+')"
git checkout -- pnpm-lock.yaml
python3 -I - "$APP" "$@" <<'PY'
import sys
app = sys.argv[1]
deps = dict(arg.split("=", 1) for arg in sys.argv[2:])
p = "pnpm-lock.yaml"
lines = open(p).read().split("\n")
start = lines.index(f"  {app}:")
end = next(k for k in range(start + 1, len(lines)) if lines[k].startswith("  ") and not lines[k].startswith("   ") and lines[k].strip())
dev = next(k for k in range(start, end) if lines[k] == "    devDependencies:")
stop = next((k for k in range(dev + 1, end) if lines[k].strip() and not lines[k].startswith("      ")), end)
while lines[stop - 1] == "":
    stop -= 1
keys = [(k, lines[k].strip().rstrip(":").strip("'")) for k in range(dev + 1, stop) if lines[k].startswith("      ") and not lines[k].startswith("       ")]
for name, version in sorted(deps.items(), reverse=True):
    if version == "-":
        at = next(k for k, key in keys if key == name)
        assert lines[at + 1].startswith("        specifier:") and lines[at + 2].startswith("        version:") and not lines[at + 3].startswith("        "), name
        del lines[at:at + 3]
        stop -= 3
        keys = [(k, lines[k].strip().rstrip(":").strip("'")) for k in range(dev + 1, stop) if lines[k].startswith("      ") and not lines[k].startswith("       ")]
        continue
    assert name not in [key for _, key in keys], name
    at = next((k for k, key in keys if key > name), stop)
    lines[at:at] = [f"      {name}:", f"        specifier: {version}", f"        version: {version}"]
    stop += 3
    keys = [(k, lines[k].strip().rstrip(":").strip("'")) for k in range(dev + 1, stop) if lines[k].startswith("      ") and not lines[k].startswith("       ")]
open(p, "w").write("\n".join(lines))
PY
echo "LOCK_DIFF_LINES=$(git diff --numstat pnpm-lock.yaml | cut -f1,2 | tr '\t' '+')"
timeout 1700 $PNPM install --frozen-lockfile $ARCH 2>&1 | grep -v "^Progress"
FROZEN=${PIPESTATUS[0]}
echo "FROZEN_EXIT=$FROZEN"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
exit "$FROZEN"
