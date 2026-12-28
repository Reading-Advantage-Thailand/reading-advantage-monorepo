// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { assertCurriculumReleaseReady } from "./curriculum-release";
import {
  SALES_CURRICULUM_APPROVED_GRAPH_SHA256,
  SALES_CURRICULUM_OWNER_APPROVAL_SHA256,
  buildStaticSalesCurriculumRows,
  curriculumRowsDigest,
  seedStaticSalesCurriculum,
} from "./static-seed";

type CurriculumRows = ReturnType<typeof buildStaticSalesCurriculumRows>;

const appRoot = resolve(import.meta.dirname, "..");
const workspaceRoot = resolve(appRoot, "../..");
const manifest = JSON.parse(readFileSync(
  resolve(appRoot, "curriculum/release-candidate.json"),
  "utf8",
)) as { approval: { evidenceRef: string; evidenceSha256: string } };
const approvalRecordSha256 = createHash("sha256")
  .update(readFileSync(resolve(workspaceRoot, manifest.approval.evidenceRef)))
  .digest("hex");
// The fixture is the curriculum graph of the seed code at release commit
// 70beeb1580f4626616d685ff4c702d015b6debd3. To make it again, run these lines
// at the repository root with Node 22. `cmp` prints nothing for an identical file.
//   D=$(mktemp -d)
//   git show 70beeb1580f4626616d685ff4c702d015b6debd3:apps/sales-advantage/scripts/static-seed.ts \
//     | sed -e '/^import { sql } from "drizzle-orm";$/d' \
//       -e '/^import { db, type DB } from "@reading-advantage\/db\/client";$/d' \
//       -e '/^import {$/,/^} from "@reading-advantage\/db\/schema";$/d' > "$D/seed.mts"
//   SEED="$D/seed.mts" node --experimental-strip-types --input-type=module -e \
//     'const m = await import(process.env.SEED); process.stdout.write(JSON.stringify(m.buildStaticSalesCurriculumRows(), null, 2) + "\n")' \
//     | cmp - apps/sales-advantage/curriculum/predecessor-ccba5498.json
const releasePredecessor = (): CurriculumRows => JSON.parse(readFileSync(
  resolve(appRoot, "curriculum/predecessor-ccba5498.json"),
  "utf8",
)) as CurriculumRows;

const sharedLessonTitle = "Universal Discovery Quiz";
const unmatchedLessonTitle = "The Stated Objection is Almost Never the Real One";

const curriculumTables: Record<string, keyof CurriculumRows> = {
  sales_modules: "modules",
  sales_lessons: "lessons",
  sales_rubrics: "rubrics",
  sales_roleplay_scenarios: "scenarios",
  sales_quiz_questions: "quizQuestions",
};

/** Reads the SQL name of a table object; this test opens no database. */
const tableName = (table: object): string =>
  (table as Record<symbol, string>)[Symbol.for("drizzle:Name")]!;

/** Holds curriculum rows in memory and records every delete; raw SQL is a no-op. */
function fakeDatabase(
  initial: CurriculumRows,
  learner: Partial<Record<string, unknown[]>> = {},
) {
  const tables = new Map<string, unknown[]>([
    ...Object.entries(curriculumTables).map(
      ([name, key]) => [name, [...initial[key]]] as [string, unknown[]],
    ),
    ...["sales_progress", "sales_roleplay_attempts", "sales_conversations",
      "sales_chat_messages"].map(
      (name) => [name, learner[name] ?? []] as [string, unknown[]],
    ),
  ]);
  const deleted: string[] = [];
  const transaction = {
    execute: async () => [],
    select: () => ({
      from: async (table: object) => tables.get(tableName(table)),
    }),
    insert: (table: object) => ({
      values: async (rows: unknown[]) => {
        tables.get(tableName(table))!.push(...rows);
      },
    }),
    delete: async (table: object) => {
      deleted.push(tableName(table));
      tables.set(tableName(table), []);
    },
  };
  const database = {
    transaction: async (run: (tx: typeof transaction) => unknown) =>
      run(transaction),
  } as unknown as Parameters<typeof seedStaticSalesCurriculum>[0];
  return { database, deleted };
}

describe("Sales curriculum upgrade from the previous release", () => {
  it("holds the exact graph of the previous release", () => {
    expect(curriculumRowsDigest(releasePredecessor())).toBe(
      "ccba5498f453f1e2982307ca29d9d56c8bf17aeb26e1d586de232b44416b8717",
    );
  });

  it("matches the fixed approval value to the approval record", () => {
    expect(manifest.approval.evidenceSha256).toBe(approvalRecordSha256);
    expect(SALES_CURRICULUM_OWNER_APPROVAL_SHA256).toBe(approvalRecordSha256);
  });

  it("passes the release gate and reconciles with one approval value", async () => {
    await assertCurriculumReleaseReady(
      manifest,
      buildStaticSalesCurriculumRows(),
      { workspaceRoot, approvalSha256: approvalRecordSha256 },
    );
    const rows = releasePredecessor();
    const shared = rows.lessons.find(
      (lesson) => lesson.title === sharedLessonTitle,
    )!;
    const { database } = fakeDatabase(rows, {
      sales_progress: [{ lessonId: shared.id }],
    });

    await expect(seedStaticSalesCurriculum(database, {
      approvalSha256: approvalRecordSha256,
    })).resolves.toBe("reconciled");
    await expect(seedStaticSalesCurriculum(database, {
      approvalSha256: approvalRecordSha256,
    })).resolves.toBe("already-complete");
    expect(SALES_CURRICULUM_APPROVED_GRAPH_SHA256).not.toBe(
      curriculumRowsDigest(releasePredecessor()),
    );
  });

  it("rejects the previous graph without the exact approval", async () => {
    const { database, deleted } = fakeDatabase(releasePredecessor());

    await expect(seedStaticSalesCurriculum(database, {
      approvalSha256: "0".repeat(64),
    })).rejects.toThrow("SALES_CURRICULUM_RECONCILIATION_APPROVAL_MISMATCH");
    expect(deleted).toEqual([]);
  });

  it.each([
    "sales_roleplay_attempts",
    "sales_conversations",
    "sales_chat_messages",
  ])("stops on the previous graph when %s has rows", async (table) => {
    const { database, deleted } = fakeDatabase(releasePredecessor(), {
      [table]: [{ id: "activity" }],
    });

    await expect(seedStaticSalesCurriculum(database, {
      approvalSha256: approvalRecordSha256,
    })).rejects.toThrow("SALES_CURRICULUM_RECONCILIATION_ACTIVITY_PRESENT");
    expect(deleted).toEqual([]);
  });

  it("stops when progress has no lesson of the same name", async () => {
    const rows = releasePredecessor();
    const unmatched = rows.lessons.find(
      (lesson) => lesson.title === unmatchedLessonTitle,
    )!;
    const { database, deleted } = fakeDatabase(rows, {
      sales_progress: [{ lessonId: unmatched.id }],
    });

    await expect(seedStaticSalesCurriculum(database, {
      approvalSha256: approvalRecordSha256,
    })).rejects.toThrow(
      "SALES_CURRICULUM_RECONCILIATION_TARGET_LESSON_MISSING",
    );
    expect(deleted).toEqual([]);
  });

  it("rejects a graph that differs from the previous release", async () => {
    const rows = releasePredecessor();
    rows.lessons[0]!.title += " changed";
    const { database, deleted } = fakeDatabase(rows);

    await expect(seedStaticSalesCurriculum(database, {
      approvalSha256: approvalRecordSha256,
    })).rejects.toThrow("SALES_CURRICULUM_INCOMPLETE_OR_INCONSISTENT");
    expect(deleted).toEqual([]);
  });
});
