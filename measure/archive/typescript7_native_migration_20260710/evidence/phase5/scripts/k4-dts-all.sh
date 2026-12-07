#!/usr/bin/env bash
# Declaration parity for the five tsup --dts packages (test-strategy.md 7a.5, row tsup-dts).
# Runs under heavy-run.sh at p2. Usage: k4-dts-all.sh <candidate dir> <role (control) dir>
# For each package it builds the control (tsup --dts, TypeScript 5.9.3) and the candidate
# (tsup without dts, then tsc --emitDeclarationOnly of TypeScript 7), then compares the exported
# names of every `types` target of the package exports map. It prints labeled lines.
CAND="$1"
CTRL="$2"
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
PNPM="corepack pnpm@11.8.0"
ALL=1
for P in utils ui avatar-kit game-contracts auth-client; do
  (cd "$CTRL/packages/$P" && timeout 600 $PNPM run build > /dev/null 2>&1)
  CRC=$?
  (cd "$CAND/packages/$P" && timeout 600 $PNPM run build > /dev/null 2>&1)
  NRC=$?
  echo "DTS_PACKAGE=$P CONTROL_BUILD_EXIT=$CRC CANDIDATE_BUILD_EXIT=$NRC"
  if [ "$CRC" -ne 0 ] || [ "$NRC" -ne 0 ]; then ALL=0; continue; fi
  TARGETS="$(cd "$CAND/packages/$P" && node -e '
    const p = require("./package.json");
    const out = new Set([p.types]);
    for (const v of Object.values(p.exports || {})) if (v && typeof v === "object" && v.types) out.add(v.types);
    console.log([...out].filter(Boolean).join(" "));')"
  for T in $TARGETS; do
    CF="$CTRL/packages/$P/$T"
    NF="$CAND/packages/$P/$T"
    if [ ! -f "$CF" ] || [ ! -f "$NF" ]; then echo "DTS_TARGET=$P/$T MISSING control=$([ -f "$CF" ] && echo 1 || echo 0) candidate=$([ -f "$NF" ] && echo 1 || echo 0)"; ALL=0; continue; fi
    R="$(cd "$CAND/packages/$P" && node "$SCRIPTS/n7-compare.js" "$CF" "$NF" "$CTRL")"
    EQ="$(echo "$R" | grep '^DTS_EXPORT_SETS_EQUAL=' | cut -d= -f2)"
    N="$(echo "$R" | grep '^DTS_EXPORTS_TSC7=' | cut -d= -f2)"
    echo "DTS_TARGET=$P/$T names=$N equal=$EQ"
    [ "$EQ" = "true" ] || ALL=0
  done
done
echo "DTS_ALL_OK=$ALL"
exit 0
