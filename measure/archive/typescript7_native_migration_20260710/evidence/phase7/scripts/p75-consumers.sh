set -euo pipefail
TREE=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7
PROBE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase6/scripts/dist-probe.js
for app in advantage-games codecamp-advantage marketing primary-advantage reading-advantage sales-advantage science-advantage workbooks; do
  cd "$TREE/apps/$app"
  echo "CONSUMER_APP=$app"
  node "$PROBE" "$TREE"
  echo "CONSUMER_OXC_RESOLVED=$(node -p 'require.resolve("oxc-parser/package.json")')"
done
