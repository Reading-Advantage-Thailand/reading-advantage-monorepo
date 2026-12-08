import { describe, expect, it } from "vitest";
import type { DB } from "@reading-advantage/db";
import {
  articles,
  longAnswerQuestions,
  multipleChoiceQuestions,
  primaryArticleObjectives,
  primaryArticleWordNodes,
  primaryBookLessons,
  primaryLegacyIdMap,
  primaryQuestionObjectives,
  sentencsAndWordsForFlashcards,
  shortAnswerQuestions,
} from "@reading-advantage/db/schema";
import { createMockDb } from "../../__tests__/mock-db.js";
import { BOOK_KEY_PATTERN } from "../book-link.js";
import { importLessonResultSchema } from "../contracts.js";
import { importLessonPackage } from "../import.js";
import { BOOKS, splitKey } from "../mapping.js";
import { parseLessonPackage, type LessonPackage } from "../package-schema.js";
import { samplePackage } from "./fixtures.js";

/** The article id a `db.new` block names. */
const DB_NEW = "44444444-4444-4444-8444-444444444444";
/** The article of a lesson row imported before. */
const EXISTING = "66666666-6666-4666-8666-666666666666";
/** A new id the legacy map would return. */
const LEGACY_MAPPED = "33333333-3333-4333-8333-333333333333";
/** The question row ids of a `db.new` block. */
const MCQ_ROW = "55555555-5555-4555-8555-555555555501";
const SAQ_ROW = "55555555-5555-4555-8555-555555555502";
const LAQ_ROW = "55555555-5555-4555-8555-555555555503";
const FLASHCARD_ROW = "55555555-5555-4555-8555-555555555504";

/** The four question tables the importer must not write for a `db.new` lesson. */
const QUESTION_TABLES = [multipleChoiceQuestions, shortAnswerQuestions, longAnswerQuestions, sentencsAndWordsForFlashcards];

/** A `db.new` block in the Workbooks shape. */
function newBlock(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    articleId: DB_NEW,
    mcq: { m1: MCQ_ROW },
    saq: { s1: SAQ_ROW },
    laq: { l1: LAQ_ROW },
    ...overrides,
  };
}

/** A package with the given `db` block (raw JSON of the new fields is allowed). */
function packageWithDb(db: Record<string, unknown>, meta: Partial<LessonPackage["meta"]> = {}): LessonPackage {
  return samplePackage(meta, { db } as unknown as Partial<LessonPackage>);
}

/** A package with no tags and no `db` block, so no link rows are expected. */
function packageWithoutTags(db: Record<string, unknown>, meta: Partial<LessonPackage["meta"]> = {}, approval?: LessonPackage["approval"]): LessonPackage {
  const pkg = packageWithDb(db, meta);
  delete (pkg as { tags?: unknown }).tags;
  pkg.bank.mcq.forEach((item) => { item.objectives = []; });
  pkg.bank.saq.forEach((item) => { item.objectives = []; });
  pkg.bank.laq.forEach((item) => { item.objectives = []; });
  if (approval) pkg.approval = approval;
  return pkg;
}

/** A mock database with the select results in call order: the lesson row, then the article check. */
function dbWith(selects: unknown[][]) {
  return createMockDb({ selectSequence: selects, insertReturning: [{ id: "row-id" }] });
}

/** The first argument of each call of a mock (the table for insert, update, and delete). */
function tablesOf(spy: { mock: { calls: unknown[][] } }): unknown[] {
  return spy.mock.calls.map((call) => call[0]);
}

/** The tables the importer selected from, in call order. */
function selectedFrom(mock: ReturnType<typeof dbWith>): unknown[] {
  return mock.select.mock.results.map((result) => {
    const builder = result.value as { from: { mock: { calls: unknown[][] } } };
    return builder.from.mock.calls[0]?.[0];
  });
}

/** The values of every insert into a table. */
function insertedValues(mock: ReturnType<typeof dbWith>, table: unknown): unknown[] {
  const values: unknown[] = [];
  mock.insert.mock.calls.forEach((call, index) => {
    if (call[0] !== table) return;
    const builder = mock.insert.mock.results[index]?.value as { values: { mock: { calls: unknown[][] } } };
    for (const args of builder?.values.mock.calls ?? []) values.push(args[0]);
  });
  return values;
}

/** The lesson row values of the last import. */
function lessonValues(mock: ReturnType<typeof dbWith>): Record<string, unknown> {
  const rows = insertedValues(mock, primaryBookLessons) as Record<string, unknown>[];
  return rows.at(-1)!;
}

describe("db.new package schema", () => {
  it("parses a package with no db block and gives an empty db", () => {
    const raw = samplePackage();
    delete (raw as { db?: unknown }).db;
    expect(parseLessonPackage(raw).db).toEqual({});
  });

  it("accepts a typed db.new block", () => {
    const pkg = parseLessonPackage(packageWithDb({ new: newBlock({ flashcardId: FLASHCARD_ROW, contentHash: "abc123", injectedAt: "2026-12-09T00:00:00.000Z" }) }));
    expect(pkg.db.new).toMatchObject({ articleId: DB_NEW, flashcardId: FLASHCARD_ROW, contentHash: "abc123", injectedAt: "2026-12-09T00:00:00.000Z" });
  });

  it("accepts a package with both db.legacy and db.new", () => {
    const pkg = parseLessonPackage(packageWithDb({ legacy: { articleId: "cmlegacy" }, new: newBlock() }));
    expect(pkg.db.legacy?.articleId).toBe("cmlegacy");
    expect(pkg.db.new).toMatchObject({ articleId: DB_NEW });
  });

  it("keeps db.legacy open to extra fields", () => {
    const pkg = parseLessonPackage(packageWithDb({ legacy: { articleId: "cmlegacy", note: "x" } }));
    expect(pkg.db.legacy).toEqual({ articleId: "cmlegacy", note: "x" });
  });

  it("rejects an unknown key inside db.new", () => {
    expect(() => parseLessonPackage(packageWithDb({ new: newBlock({ unexpected: true }) }))).toThrow();
  });

  it("rejects a db.new articleId that is not a uuid", () => {
    expect(() => parseLessonPackage(packageWithDb({ new: newBlock({ articleId: "not-a-uuid" }) }))).toThrow();
  });

  it("rejects an empty row id in a db.new question map", () => {
    expect(() => parseLessonPackage(packageWithDb({ new: newBlock({ mcq: { m1: "" } }) }))).toThrow();
  });
});

describe("importLessonPackage with db.new", () => {
  it("links a db.new package to the injected article without writing an article or question rows", async () => {
    const mock = dbWith([[], [{ id: DB_NEW }]]);
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg: packageWithoutTags({ new: newBlock() }), sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW, legacyArticleId: null, key: "o3-2/1", bookKey: "o3-2", number: 1, approved: true, tagged: false });
    expect(importLessonResultSchema.safeParse(result).success).toBe(true);
    const inserted = tablesOf(mock.insert);
    expect(inserted).not.toContain(articles);
    for (const table of QUESTION_TABLES) expect(inserted).not.toContain(table);
    expect(inserted).not.toContain(primaryQuestionObjectives);
    expect(mock.update).not.toHaveBeenCalled();
    expect(mock.delete).not.toHaveBeenCalled();
    expect(lessonValues(mock).articleId).toBe(DB_NEW);
    expect(selectedFrom(mock)).toContain(articles);
  });

  it("links a draft db.new package to the injected article too", async () => {
    const mock = dbWith([[], [{ id: DB_NEW }]]);
    const pkg = packageWithoutTags({ new: newBlock() }, {}, { lesson: { status: "draft" } });
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg, sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW, approved: false });
    expect(tablesOf(mock.insert)).not.toContain(articles);
    expect(lessonValues(mock).articleId).toBe(DB_NEW);
  });

  it("stores the lesson without an article and reports a db.new article that does not exist", async () => {
    const mock = dbWith([[], []]);
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg: packageWithoutTags({ new: newBlock() }), sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "unmapped", reason: "db.new.articleId not found", articleId: null });
    expect(selectedFrom(mock)).toContain(articles);
    const inserted = tablesOf(mock.insert);
    expect(inserted).not.toContain(articles);
    for (const table of QUESTION_TABLES) expect(inserted).not.toContain(table);
    expect(inserted).toContain(primaryBookLessons);
    expect(lessonValues(mock).articleId).toBeNull();
  });

  it("prefers db.new over a legacy article id and skips the legacy map", async () => {
    const mock = dbWith([[], [{ id: DB_NEW, newId: LEGACY_MAPPED }]]);
    const pkg = packageWithoutTags({ legacy: { articleId: "cmlegacy" }, new: newBlock() });
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg, sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW, legacyArticleId: "cmlegacy" });
    expect(selectedFrom(mock)).not.toContain(primaryLegacyIdMap);
    expect(lessonValues(mock).articleId).toBe(DB_NEW);
    expect(mock.update).not.toHaveBeenCalled();
  });

  it("does not replace the content of an existing lesson that carries db.new", async () => {
    const existing = [{ id: DB_NEW, articleId: DB_NEW }];
    const mock = dbWith([existing, existing]);
    const pkg = packageWithoutTags({ new: newBlock() });
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg, sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW });
    expect(mock.update).not.toHaveBeenCalled();
    const deleted = tablesOf(mock.delete);
    for (const table of QUESTION_TABLES) expect(deleted).not.toContain(table);
    expect(tablesOf(mock.insert)).not.toContain(articles);
    expect(lessonValues(mock).articleId).toBe(DB_NEW);
  });

  it("writes the article-level tag links for the db.new article and no question links", async () => {
    const mock = dbWith([[], [{ id: DB_NEW }]]);
    const pkg = packageWithDb({ new: newBlock() });
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg, sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW, tagged: true });
    const inserted = tablesOf(mock.insert);
    expect(inserted).toContain(primaryArticleObjectives);
    expect(inserted).toContain(primaryArticleWordNodes);
    expect(inserted).not.toContain(primaryQuestionObjectives);
    expect(inserted).not.toContain(articles);
    for (const table of QUESTION_TABLES) expect(inserted).not.toContain(table);
    expect(tablesOf(mock.delete)).toEqual([primaryArticleObjectives, primaryArticleWordNodes]);
    expect(mock.update).not.toHaveBeenCalled();
  });

  it("makes the same db.new decision in a dry run and writes nothing", async () => {
    const mock = dbWith([[], [{ id: DB_NEW }]]);
    const pkg = packageWithoutTags({ new: newBlock() });
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg, sourceFile: "q5/01.json", dryRun: true });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW });
    expect(mock.insert).not.toHaveBeenCalled();
    expect(mock.update).not.toHaveBeenCalled();
    expect(mock.delete).not.toHaveBeenCalled();
    expect(mock.transaction).not.toHaveBeenCalled();
  });
});

describe("importLessonPackage existing paths", () => {
  it("still links a legacy article and never changes it", async () => {
    const mock = dbWith([[], [{ newId: LEGACY_MAPPED }]]);
    const pkg = samplePackage({}, { db: { legacy: { articleId: "cmlegacy" } } });
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg, sourceFile: "o2/l01.json" });
    expect(result).toMatchObject({ action: "linked", articleId: LEGACY_MAPPED, legacyArticleId: "cmlegacy" });
    expect(tablesOf(mock.insert)).not.toContain(articles);
    expect(mock.update).not.toHaveBeenCalled();
    expect(lessonValues(mock).articleId).toBe(LEGACY_MAPPED);
  });

  it("still inserts a new article for an approved package with no legacy and no db.new", async () => {
    const mock = dbWith([[]]);
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg: samplePackage(), sourceFile: "origins-3.2/p01.json", newId: () => DB_NEW });
    expect(result).toMatchObject({ action: "new-article", articleId: DB_NEW });
    expect(tablesOf(mock.insert)).toContain(articles);
  });
});

/** The eleven level 5-9 keys with the series and the name each must have. */
const LEVEL_BOOKS = [
  { key: "q5", seriesKey: "quest", seriesName: "Primary Advantage Quest", name: "Primary Advantage Quest 5" },
  { key: "q6-1", seriesKey: "quest", seriesName: "Primary Advantage Quest", name: "Primary Advantage Quest 6.1" },
  { key: "q6-2", seriesKey: "quest", seriesName: "Primary Advantage Quest", name: "Primary Advantage Quest 6.2" },
  { key: "a7-1", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 7.1" },
  { key: "a7-2", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 7.2" },
  { key: "a8-1", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 8.1" },
  { key: "a8-2", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 8.2" },
  { key: "a8-3", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 8.3" },
  { key: "a9-1", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 9.1" },
  { key: "a9-2", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 9.2" },
  { key: "a9-3", seriesKey: "adventure", seriesName: "Primary Advantage Adventure", name: "Primary Advantage Adventure 9.3" },
];

describe("BOOKS level 5-9", () => {
  it("has the eleven level 5-9 keys with their series and names", () => {
    for (const book of LEVEL_BOOKS) {
      expect(BOOKS[book.key]).toEqual({ seriesKey: book.seriesKey, seriesName: book.seriesName, name: book.name });
    }
  });

  it("keeps the five existing book keys unchanged", () => {
    expect(BOOKS.o1).toEqual({ seriesKey: "origins", seriesName: "Primary Advantage Origins", name: "Primary Advantage Origins 1" });
    expect(BOOKS.o2).toEqual({ seriesKey: "origins", seriesName: "Primary Advantage Origins", name: "Primary Advantage Origins 2" });
    expect(BOOKS["o3-1"]).toEqual({ seriesKey: "origins", seriesName: "Primary Advantage Origins", name: "Primary Advantage Origins 3.1" });
    expect(BOOKS["o3-2"]).toEqual({ seriesKey: "origins", seriesName: "Primary Advantage Origins", name: "Primary Advantage Origins 3.2" });
    expect(BOOKS.q4).toEqual({ seriesKey: "quest", seriesName: "Primary Advantage Quest", name: "Primary Advantage Quest 4" });
  });

  it("splits every level 5-9 key and matches the book-link key pattern", () => {
    for (const { key } of LEVEL_BOOKS) {
      expect(BOOKS).toHaveProperty(key);
      expect(splitKey(`${key}/14`)).toEqual({ bookKey: key, number: 14 });
      expect(BOOK_KEY_PATTERN.test(key)).toBe(true);
    }
  });

  it("names every level 5-9 series with its series word", () => {
    for (const { key, seriesKey } of LEVEL_BOOKS) {
      expect(BOOKS[key]?.seriesName?.toLowerCase()).toContain(seriesKey);
    }
  });

  it("imports an a9-3/1 package that carries db.new without an unknown book key", async () => {
    const mock = dbWith([[], [{ id: DB_NEW }]]);
    const pkg = packageWithoutTags({ new: newBlock() }, { key: "a9-3/1", book: "adventure-9.3", lesson: "L01", number: 1 });
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg, sourceFile: "adventure-9.3/l01.json" });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW, bookKey: "a9-3", number: 1 });
  });
});

/** The values and the conflict set of the last lesson-row upsert of a mock. */
function lessonUpsert(mock: ReturnType<typeof dbWith>): { values: Record<string, unknown>; set: Record<string, unknown> } | undefined {
  const outer = mock.insert.mock.results.at(-1)?.value as
    | { values: { mock: { calls: unknown[][]; results: { value: unknown }[] } } }
    | undefined;
  const values = outer?.values.mock.calls.at(-1)?.[0] as Record<string, unknown> | undefined;
  const inner = outer?.values.mock.results.at(-1)?.value as { onConflictDoUpdate?: { mock: { calls: unknown[][] } } } | undefined;
  const conflict = inner?.onConflictDoUpdate?.mock.calls.at(-1)?.[0] as { set?: Record<string, unknown> } | undefined;
  return values ? { values, set: conflict?.set ?? {} } : undefined;
}

describe("re-import of a linked-new lesson", () => {
  it("keeps the stored article link when the db.new article is not found (F1)", async () => {
    const mock = dbWith([[{ articleId: EXISTING }], []]);
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg: packageWithoutTags({ new: newBlock() }), sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "unmapped", reason: "db.new.articleId not found" });
    const upsert = lessonUpsert(mock);
    expect(upsert).toBeDefined();
    // The conflict set is the write that would replace the stored link; it must never set null.
    expect(upsert!.set.articleId).not.toBeNull();
    expect(upsert!.set.articleId ?? EXISTING).toBe(EXISTING);

    // With no stored lesson row the stored article id stays null as today.
    const fresh = dbWith([[], []]);
    const freshResult = await importLessonPackage({ db: fresh as unknown as DB, pkg: packageWithoutTags({ new: newBlock() }), sourceFile: "q5/02.json" });
    expect(freshResult).toMatchObject({ action: "unmapped", reason: "db.new.articleId not found", articleId: null });
    expect(lessonValues(fresh).articleId).toBeNull();
  });

  it("stores the articleSource marker and no db.new row ids for a linked-new lesson (F2)", async () => {
    const mock = dbWith([[], [{ id: DB_NEW }]]);
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg: packageWithoutTags({ new: newBlock() }), sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "linked-new", articleId: DB_NEW });
    const stored = lessonValues(mock).package as Record<string, unknown>;
    expect(stored.articleSource).toBe("db.new");
    const serialized = JSON.stringify(stored);
    for (const id of [MCQ_ROW, SAQ_ROW, LAQ_ROW]) expect(serialized).not.toContain(id);
  });

  it("skips the content replace when the stored lesson is marked as linked by db.new (F2)", async () => {
    const mock = dbWith([[{ articleId: EXISTING, package: { articleSource: "db.new", glossary: [] } }]]);
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg: packageWithoutTags({}), sourceFile: "q5/01.json" });
    expect(result).toMatchObject({ action: "skipped", reason: "lesson is linked by db.new; the package has no db.new; content not replaced", articleId: EXISTING });
    expect(mock.update).not.toHaveBeenCalled();
    const deleted = tablesOf(mock.delete);
    for (const table of QUESTION_TABLES) expect(deleted).not.toContain(table);
    expect(deleted).not.toContain(primaryQuestionObjectives);
    const inserted = tablesOf(mock.insert);
    expect(inserted).not.toContain(articles);
    for (const table of QUESTION_TABLES) expect(inserted).not.toContain(table);
    expect(inserted).not.toContain(primaryQuestionObjectives);
    // The catalogue row keeps its stored article link.
    const upsert = lessonUpsert(mock);
    if (upsert) {
      expect(upsert.set.articleId).not.toBeNull();
      expect(upsert.set.articleId ?? EXISTING).toBe(EXISTING);
    }
  });

  it("still replaces the content of an importer-created article without the marker (F2)", async () => {
    const mock = dbWith([[{ articleId: EXISTING, package: { glossary: [] } }]]);
    const result = await importLessonPackage({ db: mock as unknown as DB, pkg: samplePackage(), sourceFile: "origins-3.2/p01.json", newId: () => DB_NEW });
    expect(result).toMatchObject({ action: "new-article", articleId: EXISTING });
    expect(mock.update).toHaveBeenCalledTimes(1);
    expect(tablesOf(mock.delete)).toContain(multipleChoiceQuestions);
    expect(tablesOf(mock.insert)).toContain(multipleChoiceQuestions);
  });
});
