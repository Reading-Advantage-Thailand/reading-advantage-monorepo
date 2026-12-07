#!/usr/bin/env bash
# Manifest-task install job body (test-strategy.md 7b.3): the first install (--no-frozen-lockfile), then the frozen replay.
# Usage: manifest-install.sh <candidate dir>. The exit code is the frozen replay exit code.
# The first install runs --offline: every package key is already in the lock and the store, so it adds no key.
CAND="$1"
PNPM="corepack pnpm@11.8.0"
ARCH="--config.supportedArchitectures.os=linux --config.supportedArchitectures.cpu=x64 --config.supportedArchitectures.libc=glibc"
cd "$CAND" || exit 1
export CI=1
timeout 1700 $PNPM install --no-frozen-lockfile --offline $ARCH 2>&1 | grep -v "^Progress"
echo "FIRST_EXIT=${PIPESTATUS[0]}"
timeout 1700 $PNPM install --frozen-lockfile $ARCH 2>&1 | grep -v "^Progress"
FROZEN=${PIPESTATUS[0]}
echo "FROZEN_EXIT=$FROZEN"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
exit "$FROZEN"
