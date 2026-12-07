#!/usr/bin/env bash
# P8.4 consumer dist probe (test-strategy.md 8c.6, Review A F4). Usage: consumers.sh <candidate tree>
# For each app of the manifest closure of activity-tutorial it loads the built checker and resolves oxc-parser.
# It prints CONSUMER_APP=, DIST_LOAD_OK_<tag>=, and OXC_RESOLVED_<tag>=.
TREE="$1"
HERE="$(cd "$(dirname "$0")" && pwd)"
APPS="advantage-games codecamp-advantage marketing primary-advantage reading-advantage sales-advantage science-advantage workbooks"
RC=0
for app in $APPS; do
  tag="apps_$(printf '%s' "$app" | sed 's/[^0-9A-Za-z]/_/g')"
  cd "$TREE/apps/$app" || { echo "CONSUMER_APP=$app"; echo "DIST_LOAD_OK_${tag}=0"; echo "OXC_RESOLVED_${tag}=unresolved"; RC=1; continue; }
  echo "CONSUMER_APP=$app"
  OUT="$(node "$HERE/dist-probe.js" "$TREE" 2>&1)"
  LOAD="$(printf '%s\n' "$OUT" | sed -n 's/^DIST_LOAD_OK=//p' | tail -1)"
  echo "DIST_LOAD_OK_${tag}=${LOAD:-0}"
  RES="$(node -p 'require.resolve("oxc-parser/package.json")' 2>/dev/null || echo unresolved)"
  echo "OXC_RESOLVED_${tag}=$RES"
  case "$RES" in "$TREE"/*) ;; *) RC=1 ;; esac
  [ "${LOAD:-0}" = "1" ] || RC=1
done
exit "$RC"
