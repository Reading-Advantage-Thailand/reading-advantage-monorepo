import { describe, expect, it } from "vitest";
import { tagsPackageSchema } from "../contracts.js";
import { backfillPrimaryTags, type TagBackfillPort } from "../backfill.js";
import { parseTagsExport } from "../objective-key.js";
import { sampleTagsExport, sampleTagsPackage } from "./fixtures.js";

const NEW_ARTICLE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LEGACY_ARTICLE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const BANK_ARTICLE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const Q1 = "11111111-1111-4111-8111-111111111111";
const S1 = "22222222-2222-4222-8222-222222222222";
const L1 = "33333333-3333-4333-8333-333333333333";
const OTHER_Q = "44444444-4444-4444-8444-444444444444";
const LEGACY_Q = "55555555-5555-4555-8555-555555555555";
const LEGACY_S = "66666666-6666-4666-8666-666666666666";

type Bank = { mcq: { id: string; question: string }[]; saq: { id: string; question: string }[]; laq: { id: string; question: string }[] };

/**
 * An in-memory port that records every write and every read call.
 * The `articleExists` method is new for the `db.new` work; it is added here so the test
 * fails on behaviour, not on a missing fake.
 */
function portWith(data: {
  articles?: string[];
  legacyArticles?: Record<string, string>;
  lessons?: Record<string, { articleId: string | null; bank: Bank }>;
  legacyQuestions?: Record<string, string>;
  questions?: Record<string, { id: string; question: string }[]>;
}) {
  const writes: { kind: "article" | "question"; payload: unknown }[] = [];
  const calls = { articleExists: [] as string[], articleIdByLegacy: [] as string[], lessonByKey: [] as string[], questionsOfArticle: [] as string[] };
  const port: TagBackfillPort & { articleExists(articleId: string): Promise<boolean> } = {
    articleExists: async (articleId) => {
      calls.articleExists.push(articleId);
      return (data.articles ?? []).includes(articleId);
    },
    articleIdByLegacy: async (legacyId) => {
      calls.articleIdByLegacy.push(legacyId);
      return data.legacyArticles?.[legacyId] ?? null;
    },
    lessonByKey: async (key) => {
      calls.lessonByKey.push(key);
      return data.lessons?.[key] ?? null;
    },
    questionIdsByLegacy: async (_type, legacyIds) => new Map(legacyIds.filter((id) => data.legacyQuestions?.[id]).map((id) => [id, data.legacyQuestions![id]])),
    questionsOfArticle: async (articleId, type) => {
      calls.questionsOfArticle.push(`${articleId}:${type}`);
      return data.questions?.[`${articleId}:${type}`] ?? [];
    },
    replaceArticleLinks: async (articleId, rows) => {
      writes.push({ kind: "article", payload: { articleId, rows } });
    },
    replaceQuestionLinks: async (questionIds, rows) => {
      writes.push({ kind: "question", payload: { questionIds, rows } });
    },
  };
  return { port, writes, calls };
}

/** A level 5-9 bank package with a `new` sibling and no legacy ids. */
function dbNewPackage(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...sampleTagsPackage({
      key: "q5/1",
      book: "quest-5",
      lesson: "L01",
      title: "Unit 1",
      role: "bank",
      level: 5,
      legacy: null,
      articleObjectives: [
        { shortId: "R12.1", role: "target" },
        { shortId: "L19.2", role: "supporting" },
      ],
      vocabulary: [
        { word: "puppy", glossaryWord: "puppies", pos: "noun", nodeId: "english.vocabulary.skill.puppy.noun", role: "glossed" },
        { word: "run", glossaryWord: null, pos: "verb", nodeId: "english.vocabulary.skill.run.verb", role: "recycled" },
      ],
      questions: [
        { id: "p1", type: "mcq", objectives: ["L19.2"] },
        { id: "s1", type: "saq", objectives: ["R12.1", "R10.2"] },
        { id: "l1", type: "laq", objectives: ["R12.1"] },
      ],
    }),
    new: { articleId: NEW_ARTICLE, mcq: { p1: Q1 }, saq: { s1: S1 }, laq: { l1: L1 } },
    ...overrides,
  };
}

/** A whole export value with one package. */
function exportWith(pkg: unknown): unknown {
  return { ...sampleTagsExport(), packages: [pkg] };
}

/** The first write of a kind. */
function writeOf(writes: { kind: string; payload: unknown }[], kind: "article" | "question"): Record<string, unknown> {
  const write = writes.find((entry) => entry.kind === kind);
  if (!write) throw new Error(`no ${kind} write`);
  return write.payload as Record<string, unknown>;
}

/** The bank rows of the article for the three question types, keyed by article and type. */
function bankRows(articleId: string): Record<string, { id: string; question: string }[]> {
  return {
    [`${articleId}:mcq`]: [{ id: Q1, question: "A different mcq wording" }],
    [`${articleId}:saq`]: [{ id: S1, question: "A different saq wording" }],
    [`${articleId}:laq`]: [{ id: L1, question: "A different laq wording" }],
  };
}

describe("tags export db.new contract", () => {
  it("parses a db.new sibling with articleId and the three question maps", () => {
    const pkg = tagsPackageSchema.parse(dbNewPackage());
    expect(pkg.new).toEqual({ articleId: NEW_ARTICLE, mcq: { p1: Q1 }, saq: { s1: S1 }, laq: { l1: L1 } });
  });

  it("accepts an absent db.new block and new: null", () => {
    const absent = dbNewPackage();
    delete absent.new;
    expect(tagsPackageSchema.safeParse(absent).success).toBe(true);
    expect(tagsPackageSchema.safeParse(dbNewPackage({ new: null })).success).toBe(true);
  });

  it("rejects an unknown key inside db.new", () => {
    expect(tagsPackageSchema.safeParse(dbNewPackage()).success).toBe(true);
    const pkg = dbNewPackage();
    (pkg.new as Record<string, unknown>).contentHash = "deadbeef";
    const result = tagsPackageSchema.safeParse(pkg);
    expect(result.success).toBe(false);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path.join("."))).toContain("new");
  });

  it("rejects a db.new articleId that is not a uuid", () => {
    expect(tagsPackageSchema.safeParse(dbNewPackage()).success).toBe(true);
    const pkg = dbNewPackage();
    (pkg.new as Record<string, unknown>).articleId = "not-a-uuid";
    const result = tagsPackageSchema.safeParse(pkg);
    expect(result.success).toBe(false);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path.join("."))).toContain("new.articleId");
  });

  it("rejects an empty value in a db.new question map", () => {
    expect(tagsPackageSchema.safeParse(dbNewPackage()).success).toBe(true);
    const pkg = dbNewPackage();
    (pkg.new as { mcq: Record<string, string> }).mcq.p1 = "";
    const result = tagsPackageSchema.safeParse(pkg);
    expect(result.success).toBe(false);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path.join("."))).toContain("new.mcq.p1");
  });

  it("keeps the legacy block shape and accepts it beside db.new", () => {
    expect(tagsPackageSchema.safeParse(sampleTagsPackage()).success).toBe(true);
    const parsed = tagsPackageSchema.parse(dbNewPackage({ legacy: { articleId: "cmlegacyart", questions: { p1: "cmlegacyq1" } } }));
    expect(parsed.legacy).toEqual({ articleId: "cmlegacyart", questions: { p1: "cmlegacyq1" } });
    expect(parsed.new).toMatchObject({ articleId: NEW_ARTICLE });
    expect(tagsPackageSchema.safeParse(dbNewPackage({ legacy: { articleId: "cmlegacyart", questions: { p1: "" } } })).success).toBe(false);
  });
});

describe("backfillPrimaryTags with db.new", () => {
  it("B1: links the article of a db.new package when the article exists", async () => {
    const pkg = dbNewPackage({ new: { articleId: NEW_ARTICLE, mcq: {}, saq: {}, laq: {} }, questions: [] });
    const { port, writes } = portWith({ articles: [NEW_ARTICLE] });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport(exportWith(pkg)) });
    expect(report).toMatchObject({ articlesMatched: 1, articlesNotFound: [], questionsMatched: 0, questionsNotMatched: [] });
    const article = writeOf(writes, "article");
    expect(article.articleId).toBe(NEW_ARTICLE);
    const rows = article.rows as { articleObjectives: unknown[]; wordNodes: unknown[] };
    expect(rows.articleObjectives).toHaveLength(2);
    expect(rows.wordNodes).toHaveLength(2);
  });

  it("B2: matches a question by the db.new uuid and ignores the text rows", async () => {
    const pkg = dbNewPackage({
      questions: [{ id: "p1", type: "mcq", objectives: ["L19.2"] }],
      new: { articleId: NEW_ARTICLE, mcq: { p1: Q1 }, saq: {}, laq: {} },
    });
    const { port, writes, calls } = portWith({
      articles: [NEW_ARTICLE],
      lessons: { "q5/1": { articleId: NEW_ARTICLE, bank: { mcq: [{ id: "p1", question: "What is in the box?" }], saq: [], laq: [] } } },
      questions: { [`${NEW_ARTICLE}:mcq`]: [{ id: Q1, question: "A completely different wording" }] },
    });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport(exportWith(pkg)) });
    expect(report).toMatchObject({ articlesMatched: 1, questionsMatched: 1, questionsNotMatched: [] });
    const question = writeOf(writes, "question");
    expect(question.questionIds).toEqual([Q1]);
    expect(question.rows).toEqual([expect.objectContaining({ questionId: Q1, questionType: "mcq", shortId: "L19.2" })]);
    expect(calls.articleExists).toContain(NEW_ARTICLE);
    expect(calls.articleIdByLegacy).toEqual([]);
  });

  it("B3: reports a db.new article that does not exist and writes nothing for it", async () => {
    const { port, writes } = portWith({ articles: [] });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport(exportWith(dbNewPackage())) });
    expect(report.articlesNotFound).toEqual([{ key: "q5/1", legacyArticleId: null }]);
    expect(report.articlesMatched).toBe(0);
    expect(writes).toEqual([]);
  });

  it("B4: reports a db.new question uuid that is not in the article and writes the others", async () => {
    const { port, writes } = portWith({
      articles: [NEW_ARTICLE],
      questions: {
        [`${NEW_ARTICLE}:mcq`]: [{ id: OTHER_Q, question: "A different mcq wording" }],
        [`${NEW_ARTICLE}:saq`]: [{ id: S1, question: "A different saq wording" }],
        [`${NEW_ARTICLE}:laq`]: [{ id: L1, question: "A different laq wording" }],
      },
    });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport(exportWith(dbNewPackage())) });
    expect(report.questionsNotMatched).toEqual([{ key: "q5/1", id: "p1", type: "mcq" }]);
    expect(report.questionsMatched).toBe(2);
    const question = writeOf(writes, "question");
    expect(question.questionIds).toEqual([S1, L1]);
    expect((question.rows as { questionId: string }[]).map((row) => row.questionId)).toEqual([S1, S1, L1]);
  });

  // B5 shows three paths in one package: db.new for p1, the legacy map for s1, and the exact text for l1.
  it("B5: prefers db.new for the article and the questions it names, then falls back", async () => {
    const pkg = dbNewPackage({
      legacy: { articleId: "cmlegacyart", questions: { p1: "cmlegacyq1", s1: "cmlegacys1" } },
      articleObjectives: [{ shortId: "R12.1", role: "target" }],
      vocabulary: [],
      questions: [
        { id: "p1", type: "mcq", objectives: ["L19.2"] },
        { id: "s1", type: "saq", objectives: ["R12.1"] },
        { id: "l1", type: "laq", objectives: ["R12.1"] },
      ],
      new: { articleId: NEW_ARTICLE, mcq: { p1: Q1 }, saq: {}, laq: {} },
    });
    const { port, writes } = portWith({
      articles: [NEW_ARTICLE],
      legacyArticles: { cmlegacyart: LEGACY_ARTICLE },
      legacyQuestions: { cmlegacyq1: LEGACY_Q, cmlegacys1: S1 },
      lessons: {
        "q5/1": {
          articleId: NEW_ARTICLE,
          bank: { mcq: [{ id: "p1", question: "old mcq" }], saq: [{ id: "s1", question: "old saq" }], laq: [{ id: "l1", question: "What do you see?" }] },
        },
      },
      questions: {
        [`${NEW_ARTICLE}:mcq`]: [{ id: Q1, question: "new mcq wording" }],
        [`${NEW_ARTICLE}:saq`]: [{ id: S1, question: "different saq wording" }],
        [`${NEW_ARTICLE}:laq`]: [{ id: L1, question: "What do you see?" }],
      },
    });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport(exportWith(pkg)) });
    expect(report).toMatchObject({ articlesMatched: 1, questionsMatched: 3, questionsNotMatched: [] });
    expect(writeOf(writes, "article").articleId).toBe(NEW_ARTICLE);
    expect(writeOf(writes, "question").questionIds).toEqual([Q1, S1, L1]);
    expect(writes.some((write) => JSON.stringify(write.payload).includes(LEGACY_ARTICLE))).toBe(false);
  });

  it("B6: reports the same counts in a dry run and writes nothing", async () => {
    const { port, writes } = portWith({ articles: [NEW_ARTICLE], questions: bankRows(NEW_ARTICLE) });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport(exportWith(dbNewPackage())), dryRun: true });
    expect(report).toMatchObject({ dryRun: true, articlesMatched: 1, questionsMatched: 3, questionsNotMatched: [] });
    expect(report.rowsWritten).toEqual({ articleObjectives: 2, questionObjectives: 4, wordNodes: 2 });
    expect(writes).toEqual([]);
  });

  it("B8: fills the three link tables of a db.new bank article", async () => {
    const { port, writes } = portWith({ articles: [NEW_ARTICLE], questions: bankRows(NEW_ARTICLE) });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport(exportWith(dbNewPackage())) });
    expect(report.rowsWritten).toEqual({ articleObjectives: 2, questionObjectives: 4, wordNodes: 2 });
    const article = writeOf(writes, "article");
    expect(article.articleId).toBe(NEW_ARTICLE);
    expect((article.rows as { articleObjectives: unknown[] }).articleObjectives).toHaveLength(2);
    expect((article.rows as { wordNodes: unknown[] }).wordNodes).toHaveLength(2);
    const question = writeOf(writes, "question");
    expect(question.questionIds).toEqual([Q1, S1, L1]);
    expect(question.rows).toHaveLength(4);
  });

  it("B7: keeps the legacy map and exact text fallbacks for a legacy-only package", async () => {
    const pkg = sampleTagsPackage({
      questions: [
        { id: "p1", type: "mcq", objectives: ["L19.2"] },
        { id: "s1", type: "saq", objectives: ["R12.1"] },
        { id: "l1", type: "laq", objectives: ["R10.2"] },
      ],
    });
    const { port, writes } = portWith({
      legacyArticles: { cmlegacyart: LEGACY_ARTICLE },
      legacyQuestions: { cmlegacyq1: Q1, cmlegacys1: S1 },
      lessons: {
        "o2/1": {
          articleId: LEGACY_ARTICLE,
          bank: { mcq: [{ id: "p1", question: "old mcq" }], saq: [{ id: "s1", question: "old saq" }], laq: [{ id: "l1", question: "What do you see?" }] },
        },
      },
      questions: { [`${LEGACY_ARTICLE}:laq`]: [{ id: L1, question: "What do you see?" }] },
    });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport({ ...sampleTagsExport(), packages: [pkg] }) });
    expect(report).toMatchObject({ articlesMatched: 1, questionsMatched: 3, questionsNotMatched: [] });
    expect(writeOf(writes, "article").articleId).toBe(LEGACY_ARTICLE);
    expect(writeOf(writes, "question").questionIds).toEqual([Q1, S1, L1]);
  });

  it("B7: keeps the lesson key and exact text path for a package without legacy ids", async () => {
    const pkg = sampleTagsExport().packages[1];
    const { port, writes } = portWith({
      lessons: { "bank-1/1": { articleId: BANK_ARTICLE, bank: { mcq: [{ id: "p1", question: "What is in the box?" }], saq: [], laq: [] } } },
      questions: { [`${BANK_ARTICLE}:mcq`]: [{ id: Q1, question: "What is in the box?" }] },
    });
    const report = await backfillPrimaryTags({ port, export: parseTagsExport({ ...sampleTagsExport(), packages: [pkg] }) });
    expect(report).toMatchObject({ articlesMatched: 1, questionsMatched: 1, questionsNotMatched: [] });
    expect(writeOf(writes, "question").questionIds).toEqual([Q1]);
  });
});
