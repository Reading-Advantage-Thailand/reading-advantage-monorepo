#!/usr/bin/env bash
# Isolation snapshot (test-strategy.md 7b.3). Usage: isolation.sh <before|after> <log-path>.
# It saves the diff of the three root files for the main tree, the role worktree, and the Phase 5 candidate.
PHASE="$1"
LOG="$2"
MAIN=/home/daniebo/Desktop/reading-advantage-monorepo
ROLE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
CAND=/home/daniebo/Desktop/rama-worktrees/ts7-candidate
{
  echo "ISOLATION_PHASE=$PHASE"
  echo "SNAPSHOT_EPOCH=$(date +%s)"
  for d in "$MAIN" "$ROLE" "$CAND"; do
    echo "TREE=$d"
    echo "DIFF_BYTES=$(git -C "$d" diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml | wc -c)"
    git -C "$d" diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml
  done
} > "$LOG"
