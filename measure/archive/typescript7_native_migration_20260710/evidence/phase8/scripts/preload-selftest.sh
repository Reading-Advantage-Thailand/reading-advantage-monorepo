#!/usr/bin/env bash
# P7.1-preload-selftest job body (test-strategy.md 7c.4, R11): the preload records a scratch typescript/lib/tsc.js stub.
# Usage: preload-selftest.sh. It prints SELFTEST_TSC_SPAWNS=, SELFTEST_TSC_ARGV1=, SELFTEST_TSC_PKG_VERSION=.
HERE="$(cd "$(dirname "$0")" && pwd)"
D="$(mktemp -d)"
mkdir -p "$D/typescript/lib"
echo '{"name":"typescript","version":"9.9.9","type":"module","bin":{"tsc":"./bin/tsc"}}' > "$D/typescript/package.json"
echo '' > "$D/typescript/lib/tsc.js"
OUT="$D/out.jsonl"
P7_PROBE_OUT="$OUT" P7_PROBE_ROOT_VERSION="1.0.0" node --require "$HERE/build-probe.js" "$D/typescript/lib/tsc.js"
node "$HERE/build-summary.js" "$OUT" "$D" none | sed 's/^BUILD_/SELFTEST_/'
RC=0
if [ "$(grep -c '"kind":"spawn"' "$OUT")" -ne 1 ]; then RC=1; fi
rm -rf "$D"
exit "$RC"
