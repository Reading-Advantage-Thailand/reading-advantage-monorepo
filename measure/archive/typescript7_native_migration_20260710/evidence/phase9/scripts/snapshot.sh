#!/usr/bin/env bash
# Captures the root-file diff of each isolation tree. Usage: snapshot.sh <outdir> <name=dir>...
OUT="$1"; shift
mkdir -p "$OUT"
for pair in "$@"; do
  name="${pair%%=*}"; dir="${pair#*=}"
  git -C "$dir" diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml > "$OUT/$name.txt"
  echo "SNAPSHOT=$name"
done
