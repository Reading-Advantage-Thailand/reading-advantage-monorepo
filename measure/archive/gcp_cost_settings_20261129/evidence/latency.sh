#!/usr/bin/env bash
# 60 sequential GETs, one second apart. Prints "http_code time_total" per line.
set -euo pipefail
url="$1"
out="$2"
: > "$out"
for i in $(seq 1 60); do
  curl -sS -o /dev/null -w '%{http_code} %{time_total}\n' --max-time 30 "$url" >> "$out"
  if [ "$i" -lt 60 ]; then sleep 1; fi
done
