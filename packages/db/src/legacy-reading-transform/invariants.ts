import type { LegacyRow } from "./context.js";
import { tables } from "./tables.js";

/** Rehearsal invariants of one dump. */
export interface Invariants {
  /** Row count per legacy table name. */
  rows: Record<string, number>;
  /** Sum of the xp ledger `xp_earned` per user. */
  xpTotals: Record<string, number>;
  /** `users.xp` per user. */
  userXp: Record<string, number>;
  /** Sum of `user_activity.xp_earned` per user. A legacy dump derives it from the ledger sums. */
  activityXp: Record<string, number>;
  /** Classroom teacher rows per teacher. */
  classesPerTeacher: Record<string, number>;
  /** Classroom student rows per classroom. */
  studentsPerClass: Record<string, number>;
  /** Question rows per article, keyed `<kind>|<articleId>`. */
  questionsPerArticle: Record<string, number>;
}

/** Options for `computeInvariants`. */
export interface InvariantOptions {
  /** Maps a legacy id to the target id, so a legacy dump compares with a target dump. */
  mapId?: (table: string, legacyId: string) => string;
}

const TARGET_TO_LEGACY = new Map<string, string>(
  tables.filter((t) => t.inRunner !== false && t.sourceTable === undefined).map((t) => [t.targetTable, t.legacyTable]),
);

/** Reads the first present column among legacy and target spellings. */
function pick(row: LegacyRow, ...names: string[]): unknown {
  for (const name of names) if (row[name] !== undefined) return row[name];
  return undefined;
}

function bump(counts: Record<string, number>, key: string, by = 1): void {
  counts[key] = (counts[key] ?? 0) + by;
}

/**
 * Sums `xp_earned` per (user, activity) from xp ledger rows.
 * @param xpLogRows Rows of the legacy xp ledger.
 * @returns Sums keyed `<userId>|<activityId>`.
 */
export function sumXpByUserActivity(xpLogRows: LegacyRow[]): Map<string, number> {
  const sums = new Map<string, number>();
  for (const row of xpLogRows) {
    const key = `${String(pick(row, "user_id", "userId"))}|${String(pick(row, "activity_id", "activityId"))}`;
    sums.set(key, (sums.get(key) ?? 0) + Number(pick(row, "xp_earned", "xpEarned") ?? 0));
  }
  return sums;
}

/**
 * Computes the rehearsal invariants of a dump: row counts per table, XP totals per user,
 * classes per teacher, students per class, and questions per article. Keys of `dump` may be
 * legacy table names or target table names, and columns may be snake case or camel case.
 * @param dump Rows per table.
 * @param options Optional id map for a legacy dump.
 * @returns The invariants.
 */
export function computeInvariants(dump: Record<string, LegacyRow[]>, options: InvariantOptions = {}): Invariants {
  const mapId = options.mapId ?? ((_table: string, id: string) => id);
  const out: Invariants = {
    rows: {},
    xpTotals: {},
    userXp: {},
    activityXp: {},
    classesPerTeacher: {},
    studentsPerClass: {},
    questionsPerArticle: {},
  };
  const ledgerSums = sumXpByUserActivity(
    dump["XPLogs"] ?? dump["xp_logs"] ?? [],
  );
  for (const [name, rows] of Object.entries(dump)) {
    const legacy = TARGET_TO_LEGACY.get(name) ?? name;
    out.rows[legacy] = rows.length;
    for (const row of rows) {
      if (legacy === "users") {
        out.userXp[String(pick(row, "id"))] = Number(pick(row, "xp") ?? 0);
      } else if (legacy === "UserActivity") {
        const user = String(pick(row, "user_id", "userId"));
        const stored = pick(row, "xpEarned", "xp_earned");
        const earned = stored !== undefined ? Number(stored) : (ledgerSums.get(`${user}|${String(row["id"])}`) ?? 0);
        bump(out.activityXp, user, earned);
      } else if (legacy === "XPLogs") {
        bump(out.xpTotals, String(pick(row, "user_id", "userId")), Number(pick(row, "xp_earned", "xpEarned") ?? 0));
      } else if (legacy === "classroomTeachers") {
        bump(out.classesPerTeacher, String(pick(row, "teacher_id", "teacherId")));
      } else if (legacy === "classroomStudents") {
        const classroom = String(pick(row, "classroom_id", "classroomId"));
        bump(out.studentsPerClass, mapId("classrooms", classroom));
      } else if (legacy === "MultipleChoiceQuestion" || legacy === "ShortAnswerQuestion" || legacy === "LongAnswerQuestion") {
        const article = pick(row, "article_id", "articleId");
        if (article !== null && article !== undefined) {
          bump(out.questionsPerArticle, `${legacy}|${mapId("articles", String(article))}`);
        }
      }
    }
  }
  return out;
}

/**
 * Compares two invariant sets. A diff line names the section and the key; it holds counts only.
 * @param source Invariants of the legacy dump.
 * @param target Invariants of the target dump.
 * @returns `ok` and the list of diff lines.
 */
export function compareInvariants(source: unknown, target: unknown): { ok: boolean; diffs: string[] } {
  const diffs: string[] = [];
  const a = source as Record<string, Record<string, number>>;
  const b = target as Record<string, Record<string, number>>;
  for (const section of Object.keys(a)) {
    const left = a[section] ?? {};
    const right = b[section] ?? {};
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
      if (left[key] !== right[key]) {
        diffs.push(`${section}.${key}: source=${String(left[key] ?? 0)} target=${String(right[key] ?? 0)}`);
      }
    }
  }
  return { ok: diffs.length === 0, diffs };
}
