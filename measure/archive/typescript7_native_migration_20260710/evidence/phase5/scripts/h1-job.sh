#!/usr/bin/env bash
# H1 job body. Runs in the probe directory, under gate.sh, under heavy-run.sh.
# Step 1 installs the chosen TypeScript 7 package into the probe directory only.
# Step 2 runs the export probe and the tsc version check.
# Usage: h1-job.sh <chosen version> <member names...>
PROBE="$(pwd)"
CHOSEN="$1"
shift
SCRIPTS="$(dirname "$0")"
rm -rf "$PROBE/node_modules" "$PROBE/package.json"
timeout 600 npm install --prefix "$PROBE" --no-package-lock --ignore-scripts --no-audit --no-fund "typescript@$CHOSEN"
echo "NPM_INSTALL_EXIT=$?"
node "$SCRIPTS/h1-probe.js" "$@"
echo "TSC_VERSION=$(./node_modules/typescript/bin/tsc --version)"
