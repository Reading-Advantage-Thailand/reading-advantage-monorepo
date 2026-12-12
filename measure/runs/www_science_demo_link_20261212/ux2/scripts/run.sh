#!/bin/bash
set -euo pipefail
cd /home/daniebo/Desktop/reading-advantage-monorepo
dir=measure/runs/www_science_demo_link_20261212/ux2
[[ "${HEAVY_RUN_ACTIVE:-}" == 1 ]]
[[ "$(git rev-parse HEAD)" == 46342caeace81da0d25291265823c27fa3494184 ]]
[[ -z "$(ss -H -ltn 'sport = :3011')" ]]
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
trap stop_server EXIT
trap 'exit 130' INT TERM HUP
deadline=$((SECONDS+180))
first=1
if [[ -f "$dir/dev.log" ]] && grep -qi 'command stopped to show the upgrade recommendation' "$dir/dev.log"; then first=2; fi
for ((attempt=first; attempt<=2; attempt++)); do
  setsid pnpm --filter www-reading-advantage exec next dev -p 3011 >>"$dir/dev.log" 2>&1 &
  pid=$!
  while (( SECONDS < deadline )) && kill -0 "$pid" 2>/dev/null; do
    if [[ "$(curl --noproxy '*' --max-time 5 -s -o /dev/null -w '%{http_code}' http://localhost:3011/en/products/science-advantage || :)" == 200 ]]; then
      if timeout 420 node "$dir/scripts/check.cjs"; then
        [[ "$(git rev-parse HEAD)" == 46342caeace81da0d25291265823c27fa3494184 ]]
        exit 0
      elif ((attempt==1)) && grep -qi 'command stopped to show the upgrade recommendation' "$dir/dev.log"; then
        break
      else exit 1; fi
    fi
    sleep 1
  done
  if (( SECONDS >= deadline || attempt == 2 )) || ! grep -Eiq 'security|upgrade' "$dir/dev.log"; then tail -25 "$dir/dev.log"; exit 1; fi
  stop_server
done
