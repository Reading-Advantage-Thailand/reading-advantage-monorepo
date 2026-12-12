#!/bin/bash
# One script: start a LOCAL next dev server on port 3014, run the UX browser check, stop the server.
set -euo pipefail
cd /home/daniebo/Desktop/reading-advantage-monorepo
dir=measure/runs/www_managed_service_link_20261212/ux
devlog=/tmp/opencode/www-link-ux-dev.log
[[ "${HEAVY_RUN_ACTIVE:-}" == 1 ]]
head_start="$(git rev-parse HEAD)"
echo "HEAD at start: $head_start"
[[ "$head_start" == 36ac0158d4f97de08bfb8cea132b6b0923cfb380 ]]
[[ -z "$(ss -H -ltn 'sport = :3014')" ]]
mkdir -p "$dir/scripts" /tmp/opencode
git status --short -- apps > "$dir/scripts/apps-status-before.txt" || :
git diff --numstat -- apps > "$dir/scripts/apps-numstat-before.txt" || :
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
  git diff --numstat -- apps > "$dir/scripts/apps-numstat-after.txt" || :
  git diff --stat fa82e204ebfb460d09914eb82bbda1233b831ca2 HEAD -- apps > "$dir/scripts/apps-diff-phase-base.txt" || :
}
trap 'stop_server; finish_log' EXIT
trap 'exit 130' INT TERM HUP
: > "$devlog"
deadline=$((SECONDS+240))
for attempt in 1 2; do
  setsid pnpm --filter www-reading-advantage exec next dev -p 3014 >>"$devlog" 2>&1 &
  pid=$!
  ready=
  while (( SECONDS < deadline )) && kill -0 "$pid" 2>/dev/null; do
    if [[ "$(curl --noproxy '*' --max-time 120 -s -o /dev/null -w '%{http_code}' http://localhost:3014/en/blog/ep-programs-is-the-roi-worth-it || :)" == 200 ]]; then ready=1; break; fi
    sleep 1
  done
  if [[ -n "$ready" ]]; then
    echo "Server ready on attempt $attempt after $SECONDS s."
    timeout 900 node "$dir/scripts/check.cjs"
    exit $?
  fi
  if (( attempt == 2 )) || (( SECONDS >= deadline )) || ! grep -Eiq 'security|upgrade' "$devlog"; then tail -25 "$devlog"; exit 1; fi
  echo "First start died; restarting once."
  stop_server
done
