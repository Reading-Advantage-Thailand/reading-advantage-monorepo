#!/usr/bin/env bash
# P6.0-install job body: the frozen install on the Phase 6 candidate, then the compiler version.
# Usage: p60-install.sh <candidate dir>. The exit code is the frozen install exit code.
CAND="$1"
PNPM="corepack pnpm@11.8.0"
ARCH="--config.supportedArchitectures.os=linux --config.supportedArchitectures.cpu=x64 --config.supportedArchitectures.libc=glibc"
cd "$CAND" || exit 1
export CI=1
timeout 1700 $PNPM install --frozen-lockfile $ARCH 2>&1 | grep -v "^Progress"
FROZEN=${PIPESTATUS[0]}
echo "FROZEN_EXIT=$FROZEN"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
exit "$FROZEN"
