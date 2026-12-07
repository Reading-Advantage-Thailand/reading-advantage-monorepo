#!/usr/bin/env bash
# N6 probe body: jest --showConfig in both apps with ts-node blocked. Runs under gate.sh under heavy-run.sh.
# The control run of N6 loaded the same configs with ts-node available. This run proves ts-node is not needed.
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
X="$(git -C "$SCRIPTS" rev-parse --show-toplevel)"
# The preload goes to the jest process only. NODE_OPTIONS on pnpm breaks its pnpmfile load.
FIRST=0
for APP in reading-advantage advantage-games; do
  cd "$X/apps/$APP" || exit 97
  echo "APP=$APP"
  timeout 300 node --import "$SCRIPTS/n6-block-tsnode.mjs" "$X/node_modules/jest/bin/jest.js" --showConfig > "/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json/N6-blocked-$APP.txt" 2> "/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json/N6-blocked-$APP.err"
  RC=$?
  echo "SHOWCONFIG_EXIT_$APP=$RC"
  echo "SHOWCONFIG_LINES_$APP=$(wc -l < /home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json/N6-blocked-$APP.txt)"
  echo "TSNODE_BLOCK_HITS_$APP=$(grep -c TSNODE_LOAD_BLOCKED /home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json/N6-blocked-$APP.err)"
  echo "HAS_ROOTDIR_$APP=$(grep -c rootDir /home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json/N6-blocked-$APP.txt)"
  if [ "$RC" -ne 0 ] && [ "$FIRST" -eq 0 ]; then FIRST=$RC; fi
done
exit "$FIRST"
