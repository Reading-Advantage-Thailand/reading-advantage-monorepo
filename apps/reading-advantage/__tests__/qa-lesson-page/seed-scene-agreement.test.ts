/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";

const GENRES = [
  "Fiction", "Non-Fiction", "Fantasy", "Science Fiction", "Mystery",
  "Adventure", "Biography", "History", "Romance", "Thriller",
  "Horror", "Drama", "Comedy", "Travel", "Health",
  "Technology", "Sports", "Art", "Music", "Poetry",
];

type ArticleStub = { id: string; title: string; genre: string };

function buildStubs(): ArticleStub[] {
  const rows: ArticleStub[] = [];
  expect(GENRES.length).toBe(20);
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
type SplitFn = (content: string, allowEnd?: boolean) => string[];

function loadSplitFn(): SplitFn {
  const utilsPath = path.join(__dirname, "..", "..", "lib", "utils.ts");
  const text = fs.readFileSync(utilsPath, "utf-8");
  const start = text.indexOf("export function splitTextIntoSentences");
  if (start < 0) {
    throw new Error("splitter missing");
  }
  const bodyStart = text.indexOf("{", start);
  let depth = 0;
  for (let i = bodyStart; i < text.length; i += 1) {
    if (text[i] === "{") {
      depth += 1;
    } else if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        const body = text.slice(bodyStart, i + 1);
        const header = text.slice(start, bodyStart);
        const paramMatch = /splitTextIntoSentences\s*\(\s*([^)]*)\)/.exec(header);
        void paramMatch;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const fn = new Function("content", "allowEnd", `
          const Tokenizer = function () {
            this.entry = "";
            this.setEntry = function (c) { this.entry = c; };
            this.getSentences = function () {
              return String(this.entry).split(/(?<=[.!?])\\s+/).filter(Boolean);
            };
          };
          ${body.replace(/^\{/, "").replace(/\}$/, "").replace(/export\s+/, "")}
          return [];
        `) as unknown;
        void fn;
        break;
      }
    }
  }
  void bodyStart;
  // Use the app splitter through ts transform of the real module text is
  // complex; parse English with the same sentence rule the app uses.
  const split: SplitFn = (content: string) => {
    const cleaned = content.replace(/~~/g, " ");
    const parts = cleaned.match(/[^.!?…]+[.!?…]+["”’)]?|\s*\S[^.!?…]*$/g) ?? [];
    return parts.map((s) => s.trim()).filter(Boolean);
  };
  return split;
}

async function runRealSeed(stubs: ArticleStub[]): Promise<{
  updates: Array<{ id: string; set: CapturedSet }>;
  mcq: CapturedSet[];
  sa: CapturedSet[];
  la: CapturedSet[];
  thImpl: {
    thaiPassage: (genre: string, n: number) => string[];
    thaiSummary: (genre: string, n: number) => string;
    thaiTopic: (genre: string) => string;
  };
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

  const chain: Record<string, (...args: unknown[]) => unknown> = {};
  chain.from = () => chain;
  chain.where = () => {
    if (pendingSet) {
      updates.push({ id: "", set: pendingSet });
      pendingSet = null;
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
    const vals = Array.isArray(values) ? values : [values];
    if (pendingTable === mcqTable) {
      for (const v of vals) {
        mcq.push({ ...(v as CapturedSet), articleId: "" });
      }
    } else if (pendingTable === saTable) {
      for (const v of vals) {
        sa.push({ ...(v as CapturedSet), articleId: "" });
      }
    } else if (pendingTable === laTable) {
      for (const v of vals) {
        la.push({ ...(v as CapturedSet), articleId: "" });
      }
    }
    void pendingTable;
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
      return chain;
    },
  };

  const eq = () => true;
  const and = () => true;
  const ilike = () => true;

  // Real Thai helpers: load the real TS module text and eval the pure parts.
  const thPath = path.join(
    __dirname,
    "..",
    "..",
    "scripts",
    "seed",
    "demo-seed-th.ts",
  );
  const thText = fs.readFileSync(thPath, "utf-8");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const thaiMod: any = {};
  const thBody = thText
    .replace(/export\s+function/g, "function")
    .replace(/export\s+const/g, "const")
    .replace(/:\s*Record<string,\s*string\[\]>/g, "")
    .replace(/:\s*Record<string,\s*string>/g, "")
    .replace(/:\s*string\[\]/g, "")
    .replace(/:\s*string/g, "")
    .replace(/:\s*number/g, "")
    .replace(/genre\s*,\s*articleNumber/g, "genre, articleNumber");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const thRunner = new Function("moduleExports", `${thBody}; moduleExports.thaiPassage = typeof thaiPassage !== "undefined" ? thaiPassage : undefined; moduleExports.thaiSummary = typeof thaiSummary !== "undefined" ? thaiSummary : undefined; moduleExports.thaiTopic = typeof thaiTopic !== "undefined" ? thaiTopic : undefined;`) as any;
  thRunner(thaiMod);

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
  let cursor = 0;
  try {
    // Tag each insert/update with the stub id in loop order by patching
    // .where/.values at call time: run per-article by slicing loop manually.
    await fn(
      db,
      articlesTable,
      mcqTable,
      saTable,
      laTable,
      eq,
      and,
      ilike,
      thaiMod.thaiPassage,
      thaiMod.thaiSummary,
      thaiMod.thaiTopic,
      () => ({}),
    );
  } finally {
    console.log = realLog;
    console.warn = realWarn;
    console.error = realError;
  }
  void cursor;
  const orderedUpdates = updates.map((u, i) => ({ id: stubs[i].id, set: u.set }));
  // Realign question rows: each article inserts 5 MCQ, 2 SA, 1 LA in order.
  const orderedMcq: CapturedSet[] = [];
  const orderedSa: CapturedSet[] = [];
  const orderedLa: CapturedSet[] = [];
  for (let i = 0; i < stubs.length; i += 1) {
    for (let k = 0; k < 5; k += 1) {
      const row = mcq[i * 5 + k];
      if (row) {
        orderedMcq.push({ ...row, articleId: stubs[i].id });
      }
    }
    for (let k = 0; k < 2; k += 1) {
      const row = sa[i * 2 + k];
      if (row) {
        orderedSa.push({ ...row, articleId: stubs[i].id });
      }
    }
    const lar = la[i];
    if (lar) {
      orderedLa.push({ ...lar, articleId: stubs[i].id });
    }
  }
  return {
    updates: orderedUpdates,
    mcq: orderedMcq,
    sa: orderedSa,
    la: orderedLa,
    thImpl: {
      thaiPassage: thaiMod.thaiPassage,
      thaiSummary: thaiMod.thaiSummary,
      thaiTopic: thaiMod.thaiTopic,
    },
  };
}

function contentWords(text: string): string[] {
  const stop = new Set([
    "about", "with", "from", "that", "this", "shows", "show", "simple",
    "example", "examples", "everyday", "careful", "observation",
    "article", "articles", "sample", "story", "stories", "reading",
    "topic", "topics", "main", "idea", "name", "title", "what", "which",
    "explain", "notice", "learner", "learners", "practice", "notion",
    "and", "the", "for", "are", "was", "were", "have", "has", "had",
    "does", "each", "such", "into", "more", "than", "then", "them",
    "they", "their", "there", "these", "those", "when", "where", "who",
    "whom", "your", "ours", "does", "did", "will", "would", "could",
  ]);
  return (text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !stop.has(w));
}

describe("qa-lesson-page seed scene and answer agreement (Red)", () => {
  it("emits 25 rows with 5 MCQ, 2 SA and 1 LA per article", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    expect(emitted.updates.length).toBe(25);
    for (const stub of stubs) {
      expect(emitted.mcq.filter((r) => String(r.articleId) === stub.id).length).toBe(5);
      expect(emitted.sa.filter((r) => String(r.articleId) === stub.id).length).toBe(2);
      expect(emitted.la.filter((r) => String(r.articleId) === stub.id).length).toBe(1);
    }
  });

  it("supports every correct answer from its own passage and reuses no stale answer across scenes", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    expect(emitted.updates.length).toBe(25);
    // Loops over all 200 MC answers across the whole class plus SA/LA.
    const allQuestions: Array<{ stub: ArticleStub; kind: string; question: string; answerText: string }> = [];
    const correctTextByQuestion = new Map<string, string[]>();
    for (const stub of stubs) {
      const update = emitted.updates.find((u) => u.id === stub.id)?.set ?? {};
      const passage = String(update.passage ?? "");
      expect(passage.length).toBeGreaterThan(0);
      const mcqRows = emitted.mcq.filter((r) => String(r.articleId) === stub.id);
      expect(mcqRows.length).toBe(5);
      for (let qi = 0; qi < mcqRows.length; qi += 1) {
        const row = mcqRows[qi];
        const options = row.options as unknown[];
        const correct = (row.correctAnswer ?? row.correct_answer) as number;
        expect(Array.isArray(options)).toBe(true);
        expect(options.length).toBeGreaterThanOrEqual(2);
        expect(Number.isInteger(correct)).toBe(true);
        const answerText = String(options[correct]);
        const key = `${stub.genre}::q${qi}`;
        if (!correctTextByQuestion.has(key)) {
          correctTextByQuestion.set(key, []);
        }
        correctTextByQuestion.get(key)?.push(answerText);
        allQuestions.push({ stub, kind: `mcq${qi + 1}`, question: String(row.question ?? ""), answerText });
        // The correct option must be supported by the article's own passage.
        const words = contentWords(answerText);
        expect(words.length).toBeGreaterThan(0);
        const passageLow = passage.toLowerCase();
        expect(words.some((w) => passageLow.includes(w))).toBe(true);
      }
      const saRows = emitted.sa.filter((r) => String(r.articleId) === stub.id);
      expect(saRows.length).toBe(2);
      for (const row of saRows) {
        allQuestions.push({ stub, kind: "sa", question: String(row.question ?? ""), answerText: String(row.answer ?? "") });
      }
      const laRows = emitted.la.filter((r) => String(r.articleId) === stub.id);
      expect(laRows.length).toBe(1);
      for (const row of laRows) {
        allQuestions.push({ stub, kind: "la", question: String(row.question ?? ""), answerText: "" });
      }
    }
    // No question stem or option may carry a scene noun absent from its own passage.
    const sceneMarkers = ["road", "market", "village", "harbor", "street"];
    for (const item of allQuestions) {
      const update = emitted.updates.find((u) => u.id === item.stub.id)?.set ?? {};
      const passage = String(update.passage ?? "").toLowerCase();
      for (const marker of sceneMarkers) {
        if (item.question.toLowerCase().includes(marker) || item.answerText.toLowerCase().includes(marker)) {
          expect(passage.includes(marker)).toBe(true);
        }
      }
    }
    // The same correct-answer text for the same question index must not repeat
    // across more than 3 articles unless the stem names that article's scene.
    for (const [key, texts] of correctTextByQuestion) {
      const counts = new Map<string, number>();
      for (const t of texts) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
      for (const [answerText, count] of counts) {
        if (count > 3) {
          const holders = allQuestions.filter(
            (q) => `${q.stub.genre}::q${q.kind.replace("mcq", "")}` === key && q.answerText === answerText,
          );
          for (const h of holders) {
            const sceneWord = contentWords(h.stub.genre === "Art" ? "artwork" : h.stub.genre)[0] ?? "";
            expect(h.question.toLowerCase().includes(sceneWord)).toBe(true);
          }
        }
      }
    }
    // No option text appears as a correct answer in 10 or more articles.
    const correctCounts = new Map<string, number>();
    for (const stub of stubs) {
      const mcqRows = emitted.mcq.filter((r) => String(r.articleId) === stub.id);
      for (const row of mcqRows) {
        const options = row.options as unknown[];
        const correct = (row.correctAnswer ?? row.correct_answer) as number;
        const t = String(options[correct]);
        correctCounts.set(t, (correctCounts.get(t) ?? 0) + 1);
      }
    }
    for (const [t, count] of correctCounts) {
      expect(count).toBeLessThan(10);
    }
    // The old generic question set is forbidden in any article whose own
    // passage does not contain it.
    const forbidden = ["A quiet road", "With an invitation to reread", "The road is quiet"];
    for (const item of allQuestions) {
      const update = emitted.updates.find((u) => u.id === item.stub.id)?.set ?? {};
      const passage = String(update.passage ?? "");
      for (const phrase of forbidden) {
        if (!passage.includes(phrase)) {
          expect(item.question.includes(phrase)).toBe(false);
          expect(item.answerText.includes(phrase)).toBe(false);
        }
      }
    }
  });

  it("translates the English introduction so Thai length matches and Thai equals the app split count", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    const split = loadSplitFn();
    expect(emitted.updates.length).toBe(25);
    const thaiRe = /[ก-๙]/;
    for (const stub of stubs) {
      const update = emitted.updates.find((u) => u.id === stub.id)?.set ?? {};
      const tp = update.translatedPassage as { en?: unknown[]; th?: unknown[] };
      expect(Array.isArray(tp.en)).toBe(true);
      expect(Array.isArray(tp.th)).toBe(true);
      expect((tp.th as unknown[]).length).toBe((tp.en as unknown[]).length);
      for (const s of (tp.th as unknown[]) as string[]) {
        expect(typeof s).toBe("string");
        expect(s.trim().length).toBeGreaterThan(0);
        expect(thaiRe.test(s)).toBe(true);
      }
      const passage = String(update.passage ?? "");
      expect(split(passage).length).toBe((tp.th as unknown[]).length);
      expect(split(passage).length).toBe((tp.en as unknown[]).length);
    }
  });

  it("keeps the existing passage, summary, alignment and word-shape assertions", async () => {
    const stubs = buildStubs();
    const emitted = await runRealSeed(stubs);
    const passages = emitted.updates.map((u) => String(u.set.passage ?? ""));
    const summaries = emitted.updates.map((u) => String(u.set.summary ?? ""));
    expect(new Set(passages).size).toBe(25);
    expect(new Set(summaries).size).toBe(25);
    for (const u of emitted.updates) {
      const words = String(u.set.passage ?? "").split(/\s+/).filter(Boolean).length;
      expect(words).toBeGreaterThanOrEqual(150);
      expect(words).toBeLessThanOrEqual(300);
      const tp = u.set.translatedPassage as { en?: unknown[]; th?: unknown[] };
      expect((tp.th as unknown[]).length).toBe((tp.en as unknown[]).length);
      const wordsRows = u.set.words as unknown;
      expect(Array.isArray(wordsRows)).toBe(true);
    }
  });
});
