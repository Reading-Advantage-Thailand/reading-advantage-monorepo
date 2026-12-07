#!/usr/bin/env bash
# P8.0 install job body (test-strategy.md 8c.7, states A8 and B8). Usage: install.sh <tree>
# A frozen install. It prints FROZEN_EXIT=, TSC_VERSION=, and LOCK_UNCHANGED=.
TREE="$1"
PNPM="corepack pnpm@11.8.0"
cd "$TREE" || exit 97
timeout 1700 $PNPM install --frozen-lockfile 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
echo "FROZEN_EXIT=$RC"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
if git -C "$TREE" diff --quiet -- pnpm-lock.yaml; then echo "LOCK_UNCHANGED=1"; else echo "LOCK_UNCHANGED=0"; fi
exit "$RC"
