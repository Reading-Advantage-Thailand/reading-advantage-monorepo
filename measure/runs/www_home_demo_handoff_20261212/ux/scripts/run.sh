#!/bin/bash
set -euo pipefail
cd /home/daniebo/Desktop/reading-advantage-monorepo
dir=measure/runs/www_home_demo_handoff_20261212/ux
[[ "${HEAVY_RUN_ACTIVE:-}" == 1 ]]
[[ -z "$(ss -H -ltn 'sport = :3012')" ]]
git rev-parse HEAD
git diff --quiet cb15cfa HEAD -- apps
pid=
stop(){
  [[ -n "$pid" ]] || return 0
  kill -TERM -- "-$pid" 2>/dev/null || :
  for i in {1..20}; do kill -0 -- "-$pid" 2>/dev/null || break; sleep .2; done
  kill -KILL -- "-$pid" 2>/dev/null || :
  wait "$pid" 2>/dev/null || :
  pid=
}
trap stop EXIT
trap 'exit 130' TERM HUP INT
export NEXT_TELEMETRY_DISABLED=1
deadline=$((SECONDS+180))
for attempt in 1 2; do
  setsid pnpm --filter www-reading-advantage exec next dev -p 3012 >>"$dir/dev.log" 2>&1 &
  pid=$!
  while (( SECONDS < deadline )) && kill -0 "$pid" 2>/dev/null; do
    if [[ "$(curl --noproxy '*' --max-time 6 -s -o /dev/null -w '%{http_code}' http://localhost:3012/en || :)" == 200 ]]; then
      if timeout 450 node "$dir/scripts/check.cjs"; then
        git rev-parse HEAD
        git diff --quiet cb15cfa HEAD -- apps
        exit 0
      elif ((attempt==1)) && grep -qi 'command stopped to show the upgrade recommendation' "$dir/dev.log" && ! kill -0 "$pid" 2>/dev/null; then break
      else exit 1; fi
    fi
    sleep 1
  done
  stop
  if (( SECONDS >= deadline || attempt == 2 )) || ! grep -Eiq 'upgrade recommendation|security upgrade' "$dir/dev.log"; then tail -25 "$dir/dev.log"; exit 1; fi
done
