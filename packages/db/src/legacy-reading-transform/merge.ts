import type { LegacyRow } from "./context.js";

/** Result of merging duplicate ledger rows. */
export interface LedgerMerge {
  /** Rows after the merge: one per (user, activity, type) group. */
  rows: LegacyRow[];
  /** Groups that held more than one row. */
  groups: number;
  /** Rows removed by the merge (the sum of group size minus one). */
  surplus: number;
}

function time(value: unknown): number {
  const ms = new Date(value as string | number | Date).getTime();
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

/**
 * Merges mapped `xp_logs` rows that share (userId, activityId, activityType): the target refuses duplicates
 * on that key. The merged row keeps the id and `createdAt` of the earliest row, the sum of `xpEarned`, and
 * the latest `updatedAt`, so the per-user ledger sum does not change.
 * @param rows Mapped ledger rows in source order.
 * @returns The merged rows (first-appearance order) and the group and surplus counts.
 */
export function mergeLedgerRows(rows: LegacyRow[]): LedgerMerge {
  const byKey = new Map<string, LegacyRow[]>();
  for (const row of rows) {
    const key = `${String(row["userId"])}\u0000${String(row["activityId"])}\u0000${String(row["activityType"])}`;
    const group = byKey.get(key);
    if (group) group.push(row);
    else byKey.set(key, [row]);
  }
  let groups = 0;
  let surplus = 0;
  const merged: LegacyRow[] = [];
  for (const group of byKey.values()) {
    const first = group[0];
    if (!first) continue;
    if (group.length === 1) {
      merged.push(first);
      continue;
    }
    groups += 1;
    surplus += group.length - 1;
    const earliest = group.reduce((a, b) => (time(b["createdAt"]) < time(a["createdAt"]) ? b : a));
    const latest = group.reduce((a, b) => (time(b["updatedAt"]) > time(a["updatedAt"]) ? b : a));
    merged.push({
      ...earliest,
      xpEarned: group.reduce((sum, row) => sum + Number(row["xpEarned"] ?? 0), 0),
      updatedAt: latest["updatedAt"],
    });
  }
  return { rows: merged, groups, surplus };
}

/**
 * Applies the same grouping to legacy `XPLogs` rows, for the source side of the invariants: one row per
 * (user, activity, type) group with the group's XP sum.
 * @param rows Legacy ledger rows.
 * @returns One row per group.
 */
export function mergeLegacyLedger(rows: LegacyRow[]): LegacyRow[] {
  const byKey = new Map<string, LegacyRow>();
  for (const row of rows) {
    const key = `${String(row["user_id"])}\u0000${String(row["activity_id"])}\u0000${String(row["activity_type"])}`;
    const known = byKey.get(key);
    byKey.set(
      key,
      known ? { ...known, xp_earned: Number(known["xp_earned"] ?? 0) + Number(row["xp_earned"] ?? 0) } : row,
    );
  }
  return [...byKey.values()];
}
