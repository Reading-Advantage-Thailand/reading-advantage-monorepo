#!/usr/bin/env bash
# Isolation snapshot (test-strategy.md 7a.3). Usage: isolation.sh <before|after> <log-path>.
# It saves the diff of the three root files for the main tree and the role worktree.
# The snapshot form fits a main tree that another session may edit.
PHASE="$1"
LOG="$2"
MAIN=/home/daniebo/Desktop/reading-advantage-monorepo
ROLE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
{
  echo "ISOLATION_PHASE=$PHASE"
  echo "SNAPSHOT_EPOCH=$(date +%s)"
  for d in "$MAIN" "$ROLE"; do
    echo "TREE=$d"
    echo "DIFF_BYTES=$(git -C "$d" diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml | wc -c)"
    git -C "$d" diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml
  done
} > "$LOG"
