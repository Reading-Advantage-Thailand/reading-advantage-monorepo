#!/bin/bash
# One script: start a LOCAL next dev server on port 3013, run the UX browser check, stop the server.
set -euo pipefail
cd /home/daniebo/Desktop/reading-advantage-monorepo
dir=measure/runs/www_science_demo_intent_20261212/ux
[[ "${HEAVY_RUN_ACTIVE:-}" == 1 ]]
head_start="$(git rev-parse HEAD)"
echo "HEAD at start: $head_start"
[[ "$head_start" == 9d4a70b1977ef33ac155a93ad690477da80f0ca4 ]]
[[ -z "$(ss -H -ltn 'sport = :3013')" ]]
mkdir -p "$dir/scripts"
git status --short -- apps > "$dir/scripts/apps-status-before.txt" || :
pid=
stop_server(){
  if [[ -n "$pid" ]]; then
    kill -TERM -- "-$pid" 2>/dev/null || :
    for _ in {1..20}; do kill -0 -- "-$pid" 2>/dev/null || break; sleep .2; done
    kill -KILL -- "-$pid" 2>/dev/null || :
    wait "$pid" 2>/dev/null || :
    pid=
  fi
}
finish_log(){
  echo "HEAD at end: $(git rev-parse HEAD)"
  git status --short -- apps > "$dir/scripts/apps-status-after.txt" || :
  git diff --stat 751e4e9d4 HEAD -- apps > "$dir/scripts/apps-diff-751e4e9d4.txt" || :
}
trap 'stop_server; finish_log' EXIT
trap 'exit 130' INT TERM HUP
: > "$dir/dev.log"
deadline=$((SECONDS+180))
for attempt in 1 2; do
  setsid pnpm --filter www-reading-advantage exec next dev -p 3013 >>"$dir/dev.log" 2>&1 &
  pid=$!
  ready=
  while (( SECONDS < deadline )) && kill -0 "$pid" 2>/dev/null; do
    if [[ "$(curl --noproxy '*' --max-time 5 -s -o /dev/null -w '%{http_code}' http://localhost:3013/en/products/science-advantage || :)" == 200 ]]; then ready=1; break; fi
    sleep 1
  done
  if [[ -n "$ready" ]]; then
    echo "Server ready on attempt $attempt after $SECONDS s."
    timeout 600 node "$dir/scripts/check.cjs"
    exit $?
  fi
  if (( attempt == 2 )) || (( SECONDS >= deadline )) || ! grep -Eiq 'security|upgrade' "$dir/dev.log"; then tail -25 "$dir/dev.log"; exit 1; fi
  echo "First start died; restarting once."
  stop_server
done
