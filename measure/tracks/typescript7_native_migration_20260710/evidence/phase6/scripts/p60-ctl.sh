#!/usr/bin/env bash
# P6.0-ctl job body: the control compiler version on the role worktree (state A6).
# Usage: p60-ctl.sh <control dir>. The exit code is the tsc exit code.
CTL="$1"
PNPM="corepack pnpm@11.8.0"
cd "$CTL" || exit 1
OUT="$($PNPM exec tsc --version 2>&1 | tail -1)"
echo "TSC_VERSION=$OUT"
[ "$OUT" = "Version 5.9.3" ] && exit 0
exit 1
