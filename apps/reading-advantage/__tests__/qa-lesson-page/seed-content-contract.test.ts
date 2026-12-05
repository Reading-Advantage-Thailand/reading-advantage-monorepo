/** @jest-environment node */
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { execFileSync } from "child_process";
import {
  thaiPassage,
  thaiSummary,
  thaiTopic,
  thaiDefinitions,
} from "../../scripts/seed/demo-seed-th";

const GENRES = [
  "Fiction", "Non-Fiction", "Fantasy", "Science Fiction", "Mystery",
  "Adventure", "Biography", "History", "Romance", "Thriller",
  "Horror", "Drama", "Comedy", "Travel", "Health",
  "Technology", "Sports", "Art", "Music", "Poetry",
];

type ArticleStub = { id: string; title: string; genre: string };

function buildStubs(): ArticleStub[] {
  const rows: ArticleStub[] = [];
  for (let i = 0; i < 25; i += 1) {
    const genre = GENRES[i % GENRES.length];
    rows.push({
      id: `article-${i + 1}`,
      title: `Article ${i + 1}: ${genre} Sample`,
      genre,
    });
  }
  return rows;
}

type CapturedSet = Record<string, unknown> & { articleId?: string };

async function runRealSeed(stubs: ArticleStub[]): Promise<{
  updates: Array<{ id: string; set: CapturedSet }>;
  mcq: CapturedSet[];
  sa: CapturedSet[];
  la: CapturedSet[];
}> {
  const seedPath = path.join(
    __dirname,
    "..",
    "..",
    "scripts",
    "seed",
    "demo-seed.ts",
  );
  const text = fs.readFileSync(seedPath, "utf-8");
  const start = text.indexOf("async function seedDemoArticleContent");
  const endMarker = "Generate SRS flashcards";
  const end = text.indexOf(endMarker);
  if (start < 0 || end < 0 || end <= start) {
    throw new Error("seedDemoArticleContent block missing");
  }
  const block = text.slice(start, end);
  const bodyStart = block.indexOf("{");
  const bodyEnd = block.lastIndexOf("}");
  if (bodyStart < 0 || bodyEnd < 0) {
    throw new Error("seed body braces missing");
  }
  const body = block.slice(bodyStart + 1, bodyEnd);

  const updates: Array<{ id: string; set: CapturedSet }> = [];
  const mcq: CapturedSet[] = [];
  const sa: CapturedSet[] = [];
  const la: CapturedSet[] = [];

  const articlesTable = { table: "articles" };
  const mcqTable = { table: "mcq" };
  const saTable = { table: "sa" };
  const laTable = { table: "la" };

  let pendingSet: CapturedSet | null = null;
  let pendingTable: unknown = null;
  let pendingValues: unknown = null;

  const chain: Record<string, (...args: unknown[]) => unknown> = {};
  chain.from = () => chain;
  chain.where = (...args: unknown[]) => {
    void args;
    if (pendingSet) {
      updates.push({ id: String((pendingSet as Record<string, unknown>).articleId ?? ""), set: pendingSet });
      void pendingTable;
      pendingSet = null;
    }
    if (pendingValues) {
      const vals = Array.isArray(pendingValues) ? pendingValues : [pendingValues];
      if (pendingTable === mcqTable) {
        for (const v of vals) {
          mcq.push(v as CapturedSet);
        }
      } else if (pendingTable === saTable) {
        for (const v of vals) {
          sa.push(v as CapturedSet);
        }
      } else if (pendingTable === laTable) {
        for (const v of vals) {
          la.push(v as CapturedSet);
        }
      }
      pendingValues = null;
    }
    return chain;
  };
  chain.orderBy = () => chain;
  chain.limit = async () => stubs;
  chain.set = (set: unknown) => {
    pendingSet = set as CapturedSet;
    return chain;
  };
  chain.values = (values: unknown) => {
    pendingValues = values;
    if (pendingTable === mcqTable) {
      const vals = Array.isArray(values) ? values : [values];
      for (const v of vals) {
        mcq.push(v as CapturedSet);
      }
      pendingValues = null;
    } else if (pendingTable === saTable) {
      const vals = Array.isArray(values) ? values : [values];
      for (const v of vals) {
        sa.push(v as CapturedSet);
      }
      pendingValues = null;
    } else if (pendingTable === laTable) {
      const vals = Array.isArray(values) ? values : [values];
      for (const v of vals) {
        la.push(v as CapturedSet);
      }
      pendingValues = null;
    }
    return chain;
  };

  const db = {
    select: () => chain,
    update: (table: unknown) => {
      pendingTable = table;
      pendingSet = null;
      return chain;
    },
    delete: (table: unknown) => {
      pendingTable = table;
      return chain;
    },
    insert: (table: unknown) => {
      pendingTable = table;
      pendingValues = null;
      return chain;
    },
  };

  const eq = (...args: unknown[]): unknown => {
    void args;
    return true;
  };
  const and = (...args: unknown[]): unknown => {
    void args;
    return true;
  };
  const ilike = (...args: unknown[]): unknown => {
    void args;
    return true;
  };

  // The real function body closes over db, tables, eq/and/ilike and the Thai helpers.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as any;
  const fn = new AsyncFunction(
    "db",
    "articles",
    "multipleChoiceQuestions",
    "shortAnswerQuestions",
    "longAnswerQuestions",
    "eq",
    "and",
    "ilike",
    "thaiPassage",
    "thaiSummary",
    "thaiTopic",
    "thaiDefinitions",
    body,
  );
  const quiet = { log: () => undefined, warn: () => undefined, error: () => undefined };
  const realLog = console.log;
  const realWarn = console.warn;
  const realError = console.error;
  console.log = quiet.log;
  console.warn = quiet.warn;
  console.error = quiet.error;
  try {
    await fn(
      db,
      articlesTable,
      mcqTable,
      saTable,
      laTable,
      eq,
      and,
      ilike,
      thaiPassage,
      thaiSummary,
      thaiTopic,
      thaiDefinitions,
    );
  } finally {
    console.log = realLog;
    console.warn = realWarn;
    console.error = realError;
  }
  // Rewrite update ids: the body filters by articles.id, but our chain stored
  // an empty id. Realign by order: one update per stub in loop order.
  const ordered = updates.map((u, i) => ({ id: stubs[i].id, set: u.set }));
  return { updates: ordered, mcq, sa, la };
}

function runRealDatasetEval(rows: unknown[]): { exit: number; output: string } {
  const candidates = [
    path.join(__dirname, "..", "..", "..", "..", "measure", "archive", "reading_standard_base_20261126", "checks", "seed-acceptance.sh"),
    path.join(__dirname, "..", "..", "..", "..", "measure", "tracks", "reading_standard_base_20261126", "checks", "seed-acceptance.sh"),
    path.join("/home/daniebo/Desktop/rama-worktrees/reading-standard-base", "measure", "archive", "reading_standard_base_20261126", "checks", "seed-acceptance.sh"),
    path.join("/home/daniebo/Desktop/rama-worktrees/reading-standard-base", "measure", "tracks", "reading_standard_base_20261126", "checks", "seed-acceptance.sh"),
  ];
  const resolved = candidates.find((candidate) => fs.existsSync(candidate));
  if (!resolved) {
    throw new Error("seed-acceptance.sh not found");
  }
  const text = fs.readFileSync(resolved, "utf-8");
  const start = text.indexOf("dataset_eval() {");
  const anchor = text.indexOf("db_reachable()", start);
  if (start < 0 || anchor < 0) {
    throw new Error("dataset_eval block missing");
  }
  const head = text.slice(start, anchor);
  const close = head.lastIndexOf("\n}");
  const fnText = head.slice(0, close + 3);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seed-eval-"));
  const jsonPath = path.join(dir, "rows.json");
  fs.writeFileSync(jsonPath, JSON.stringify(rows));
  const shPath = path.join(dir, "run.sh");
  fs.writeFileSync(shPath, `${fnText}\ndataset_eval "$1" "seed-contract-red"\n`);
  try {
    const out = execFileSync("bash", [shPath, jsonPath], { encoding: "utf-8" });
    return { exit: 0, output: out };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    const output = String(e.stdout ?? e.stderr ?? err);
    return { exit: e.status ?? 1, output };
  }
}

describe("qa-lesson-page seed content contract (Red)", () => {
  it("generates 25 rows through the real seed function with the real titles", async () => {
    const stubs = buildStubs();
    expect(stubs.length).toBe(25);
    const emitted = await runRealSeed(stubs);
    expect(emitted.updates.length).toBe(25);
  });

  it("gives every article a first MCQ with one correct option and no duplicate", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    expect(emitted.mcq.length).toBeGreaterThan(0);
    const byArticle = new Map<string, CapturedSet[]>();
    for (const row of emitted.mcq) {
      const id = String(row.articleId ?? "");
      if (!byArticle.has(id)) {
        byArticle.set(id, []);
      }
      byArticle.get(id)?.push(row);
    }
    expect(byArticle.size).toBe(25);
    for (const [id, rows] of byArticle) {
      const first = rows[0];
      const options = first.options as unknown[];
      const correct = (first.correctAnswer ?? first.correct_answer) as number;
      expect(Array.isArray(options)).toBe(true);
      expect(options.length).toBeGreaterThan(0);
      expect(new Set(options.map((o) => String(o))).size).toBe(options.length);
      expect(Number.isInteger(correct)).toBe(true);
      expect(correct).toBeGreaterThanOrEqual(0);
      expect(correct).toBeLessThan(options.length);
      void id;
    }
  });

  it("writes 25 distinct passages and 25 distinct summaries with aligned Thai", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    const passages = emitted.updates.map((u) => String(u.set.passage ?? ""));
    const summaries = emitted.updates.map((u) => String(u.set.summary ?? ""));
    expect(passages.length).toBe(25);
    expect(new Set(passages).size).toBe(25);
    expect(new Set(summaries).size).toBe(25);
    for (const u of emitted.updates) {
      const tp = u.set.translatedPassage as { en?: unknown[]; th?: unknown[] };
      expect(Array.isArray(tp.en)).toBe(true);
      expect(Array.isArray(tp.th)).toBe(true);
      expect((tp.th as unknown[]).length).toBe((tp.en as unknown[]).length);
      const words = String(u.set.passage ?? "").split(/\s+/).filter(Boolean).length;
      expect(words).toBeGreaterThanOrEqual(150);
      expect(words).toBeLessThanOrEqual(300);
    }
  });

  it("names a topic word of its own article in every question stem", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    expect(emitted.updates.length).toBe(25);
    for (let i = 0; i < stubs.length; i += 1) {
      const genre = stubs[i].genre.toLowerCase();
      const articleMcq = emitted.mcq.filter((r) => String(r.articleId) === stubs[i].id);
      const articleSa = emitted.sa.filter((r) => String(r.articleId) === stubs[i].id);
      const stems = [...articleMcq, ...articleSa].map((r) => String(r.question ?? "").toLowerCase());
      expect(stems.length).toBeGreaterThan(0);
      for (const stem of stems) {
        expect(stem).toContain(genre === "art" ? "artwork" : genre);
      }
    }
  });

  it("passes the real dataset_eval on the emitted rows", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    const rows = stubs.map((stub) => {
      const update = emitted.updates.find((u) => u.id === stub.id)?.set ?? {};
      const mcq = emitted.mcq
        .filter((r) => String(r.articleId) === stub.id)
        .map((r, idx) => ({
          id: `mcq-${stub.id}-${idx}`,
          question: String(r.question ?? ""),
          options: r.options,
          correctAnswer: (r.correctAnswer ?? r.correct_answer) as number,
        }));
      const sa = emitted.sa
        .filter((r) => String(r.articleId) === stub.id)
        .map((r, idx) => ({ id: `sa-${stub.id}-${idx}`, question: String(r.question ?? "") }));
      const la = emitted.la
        .filter((r) => String(r.articleId) === stub.id)
        .map((r, idx) => ({ id: `la-${stub.id}-${idx}`, question: String(r.question ?? "") }));
      return {
        id: stub.id,
        title: String(update.title ?? stub.title),
        genre: stub.genre,
        passage: String(update.passage ?? ""),
        summary: String(update.summary ?? ""),
        image_description: String(update.imageDescription ?? update.image_description ?? ""),
        translatedPassage: update.translatedPassage,
        translatedSummary: update.translatedSummary,
        questions: { mcq, sa, la },
        words: update.words,
      };
    });
    expect(rows.length).toBe(25);
    const result = runRealDatasetEval(rows);
    expect(result.exit).toBe(0);
  });
});
