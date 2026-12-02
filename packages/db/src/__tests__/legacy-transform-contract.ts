/**
 * P5.2 Red shared contract: the seam P5.3 Green implements.
 *
 * Module under test: packages/db/src/legacy-reading-transform/index.ts
 * Runner under test: packages/db/scripts/legacy-reading-transform.ts
 *
 * Neither file exists at the Red HEAD, so every loader below returns
 * null instead of throwing. Each test fails on the labeled presence
 * assertion (missing behavior), never on a setup error. After Green
 * lands, the same tests exercise the real functions with fixtures built
 * from the real legacy column lists in
 * /home/daniebo/review-p48/prodcheck/cols-reading_advantage.txt and the
 * real label lists in enums-reading_advantage.txt.
 *
 * Expected P5.3 seam (per the P5.2 design brief):
 * - pure functions per table: mapRow(legacyRow, ctx) -> target row(s);
 *   mapRow may be async (password hashing) and tests always await it.
 * - an id-map context from createTransformContext with mapId (cast when
 *   the value parses as UUID, else mint and memoize) and requireMapped
 *   (throws on an FK to a missing parent).
 * - enum map tables behind mapEnumLabel (throws on unknown labels).
 * - the password transform takes an injected hashPassword so that
 *   packages/db never imports @reading-advantage/auth (dependency order
 *   is db -> auth; the runner wires the real auth hasher).
 */
import { resolve } from "node:path";
import { expect } from "vitest";

export type LegacyRow = Record<string, unknown>;

export interface TransformContext {
  mapId(table: string, legacyId: string): string;
  requireMapped(table: string, legacyId: string): string;
  /** Finds the mapped id of a legacy id among the named tables, or null. */
  resolveReference(
    tableNames: readonly string[],
    legacyId: string,
  ): string | null;
  registerUsername(name: string): void;
  linkGoogleSubject(userId: string, subject: string): void;
  linkClassroomTeacher(
    classroomId: string,
    teacherId: string,
    teacherName: string | null,
  ): void;
  userName(userId: string): string | null;
  userSchool(userId: string): string | null;
  xpByUserActivity: Map<string, number>;
}

export interface TableTransform {
  legacyTable: string;
  targetTable: string;
  /** Legacy columns with no target. Must match the map exactly. */
  drops: string[];
  mapRow: (row: LegacyRow, ctx: TransformContext) => unknown;
}

export interface TransformApi {
  tables: TableTransform[];
  createTransformContext: (opts: {
    hashPassword: (plain: string) => Promise<string>;
    reservedSchoolId?: string;
  }) => TransformContext;
  mapEnumLabel: (enumName: string, label: string) => string;
  deriveUsername: (
    legacyUser: { id: string; email?: string | null },
    ctx: TransformContext,
  ) => { username: string; displayUsername: string };
  transformPassword: (
    stored: string | null | undefined,
    hashPassword: (plain: string) => Promise<string>,
  ) => Promise<string | null>;
  sumXpByUserActivity: (xpLogRows: LegacyRow[]) => Map<string, number>;
  computeInvariants: (
    tables: Record<string, LegacyRow[]>,
  ) => Record<string, unknown>;
  compareInvariants: (
    source: unknown,
    target: unknown,
  ) => { ok: boolean; diffs: string[] };
}

export interface TableAdapter {
  readTable(name: string): Promise<LegacyRow[]>;
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
}

export interface RunnerApi {
  runLegacyReadingTransform: (args: {
    source: TableAdapter;
    target: TableAdapter;
    hashPassword: (plain: string) => Promise<string>;
    reservedSchoolId?: string;
    log?: (line: string) => void;
    verifyPassword?: (plain: string, hash: string) => Promise<boolean>;
  }) => Promise<{ tablesWritten: string[] }>;
}

const TRANSFORM_PATH = resolve(
  import.meta.dirname,
  "../legacy-reading-transform/index.js",
);
const RUNNER_PATH = resolve(
  import.meta.dirname,
  "../../scripts/legacy-reading-transform.js",
);

/** Fake Argon2id-shaped hasher. Never contains the input password. */
export function fakeHashPassword(plain: string): Promise<string> {
  if (plain.length === 0) throw new Error("fake hasher refuses empty input");
  return Promise.resolve(`$argon2id$red-fake$v1$len${plain.length}`);
}

function isTransformApi(mod: unknown): mod is TransformApi {
  if (mod === null || typeof mod !== "object") return false;
  const m = mod as Record<string, unknown>;
  return (
    Array.isArray(m["tables"]) &&
    typeof m["createTransformContext"] === "function" &&
    typeof m["mapEnumLabel"] === "function" &&
    typeof m["deriveUsername"] === "function" &&
    typeof m["transformPassword"] === "function" &&
    typeof m["sumXpByUserActivity"] === "function" &&
    typeof m["computeInvariants"] === "function" &&
    typeof m["compareInvariants"] === "function"
  );
}

/** Loads the transform module, or null when Green has not added it. */
export async function loadTransform(): Promise<TransformApi | null> {
  try {
    const mod: unknown = await import(TRANSFORM_PATH);
    return isTransformApi(mod) ? mod : null;
  } catch {
    return null;
  }
}

/** Loads the runner script, or null when Green has not added it. */
export async function loadRunner(): Promise<RunnerApi | null> {
  try {
    const mod: unknown = await import(RUNNER_PATH);
    if (mod === null || typeof mod !== "object") return null;
    const fn = (mod as Record<string, unknown>)["runLegacyReadingTransform"];
    return typeof fn === "function" ? (mod as RunnerApi) : null;
  } catch {
    return null;
  }
}

/** Labeled presence assertion shared by every behavior test. */
export function expectTransformLoaded(
  api: TransformApi | null,
): asserts api is TransformApi {
  const transform_module_loaded = api === null ? 0 : 1;
  expect(transform_module_loaded).toBe(1);
  if (api === null) throw new Error("unreachable: transform module absent");
}

export function findTable(
  api: TransformApi,
  legacyTable: string,
): TableTransform | undefined {
  const found = api.tables.filter((t) => t.legacyTable === legacyTable);
  expect(found.length <= 1 ? 1 : 0).toBe(1);
  return found[0];
}

export function expectTable(
  api: TransformApi,
  legacyTable: string,
): TableTransform {
  const table = findTable(api, legacyTable);
  const table_present = table === undefined ? 0 : 1;
  expect(table_present).toBe(1);
  if (table === undefined) throw new Error(`unreachable: ${legacyTable}`);
  return table;
}
