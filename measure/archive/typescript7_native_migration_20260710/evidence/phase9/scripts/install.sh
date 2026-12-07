#!/usr/bin/env bash
# Frozen install gate for one tree (test-strategy.md 9c.7). Usage: install.sh <tree>
TREE="$1"
cd "$TREE" || exit 97
BEFORE="$(git status --porcelain --untracked-files=no -- pnpm-lock.yaml)"
set +e
timeout 1700 corepack pnpm@11.8.0 install --frozen-lockfile 2>&1 | grep -v '^Progress'
RC=${PIPESTATUS[0]}
set -e
AFTER="$(git status --porcelain --untracked-files=no -- pnpm-lock.yaml)"
echo "FROZEN_EXIT=$RC"
echo "TSC_VERSION=$(corepack pnpm@11.8.0 exec tsc --version 2>&1 | tail -1)"
if [ "$BEFORE" = "$AFTER" ]; then echo "LOCK_UNCHANGED=1"; else echo "LOCK_UNCHANGED=0"; fi
exit "$RC"
