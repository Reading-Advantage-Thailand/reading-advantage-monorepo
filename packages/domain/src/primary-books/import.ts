import { and, eq } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import {
  articles,
  longAnswerQuestions,
  multipleChoiceQuestions,
  primaryArticleObjectives,
  primaryArticleWordNodes,
  primaryBookLessons,
  primaryBookSeries,
  primaryBooks,
  primaryLegacyIdMap,
  primaryQuestionObjectives,
  sentencsAndWordsForFlashcards,
  shortAnswerQuestions,
} from "@reading-advantage/db/schema";
import { createTenantDB } from "../db-contract.js";
import type { ImportLessonResult } from "./contracts.js";
import { GRAPH_RELEASE } from "../primary-mastery/objective-key.js";
import { LEGACY_ARTICLE_TABLE } from "../primary-mastery/backfill.js";
import { BOOKS, hasTags, legacyArticleIdOf, splitKey, toArticleRow, toFlashcardRow, toLessonPackageJson, toQuestionRows, toTagRows, type QuestionRows } from "./mapping.js";
import type { LessonPackage } from "./package-schema.js";
import { printLessonSchema, type PrintLesson } from "./print/contracts.js";

/** Options of one package import. */
export interface ImportLessonPackageOptions {
  /** The database (a direct connection; the importer runs one transaction per lesson). */
  db: DB;
  pkg: LessonPackage;
  /** The package path, stored on the lesson row. */
  sourceFile: string;
  /** With true the importer decides and reports, and writes nothing. */
  dryRun?: boolean;
  /** Makes the uuid of a new article. Tests replace it. */
  newId?: () => string;
  /** The Workbooks print file of this lesson: its path (for messages) and its parsed JSON. */
  printFile?: { source: string; content: unknown };
  /** The Workbooks commit of the print export; stored with the print data. */
  workbooksCommit?: string;
}

/**
 * Imports one Workbooks lesson package into the class book catalogue (FR-2). Idempotent on the
 * natural keys (`primary_books.key`, `primary_book_lessons.key`). Every workbook package gets its
 * catalogue rows (series, book, lesson with the approval flag). A package that names a legacy
 * article links to it through `primary_legacy_id_map` and never changes that article (Tutor
 * reads it); a package with a legacy article the map does not know is stored without an article
 * and reported. A `db.new` article id takes precedence over legacy ids and printed or replaced
 * article ids; when that article exists, the lesson links to it as `linked-new` without writing
 * its article or question rows. Tagged `db.new` lessons get article-level links only. An approved
 * package with no legacy or `db.new` article gets a new article, its questions, and its flashcard
 * row, all written in one transaction; a draft one waits (catalogue only). A level-bank article
 * is skipped. Re-imports never unlink a lesson. The `articleSource` marker follows a stored
 * `db.new` link through an unmapped import and blocks later content replacement without `db.new`.
 * The objective and vocabulary link rows (FR-4 of primary_objective_tags_20261006)
 * are written with the questions; linked articles get their article-level links only, since their
 * question rows belong to Tutor and the backfill. A print file is validated before any write and
 * stored as `package.printLesson`; a lesson without one stores none.
 * @param options The database, the package, the source path, and the dry-run switch.
 * @returns What the importer did with the lesson.
 */
export async function importLessonPackage(options: ImportLessonPackageOptions): Promise<ImportLessonResult> {
  const { pkg, sourceFile, dryRun = false } = options;
  const db = createTenantDB(options.db, { schoolId: null }).unscoped("catalogue import: the catalogue and article tables are global (EXEMPT); privileged CLI, no tenant");
  const newId = options.newId ?? (() => crypto.randomUUID());
  const { bookKey, number } = splitKey(pkg.meta.key);
  const approved = pkg.approval?.lesson?.status === "approved";
  const base = { key: pkg.meta.key, title: pkg.meta.title, bookKey, number, legacyArticleId: legacyArticleIdOf(pkg), approved, tagged: false, printed: false };
  if (pkg.meta.role !== "workbook") return { ...base, action: "skipped", articleId: null, reason: `role ${pkg.meta.role}` };
  const printLesson = options.printFile ? parsePrintFile(options.printFile, pkg.meta.key, options.workbooksCommit) : null;
  const tagged = hasTags(pkg);
  if (tagged) toTagRows(pkg, "00000000-0000-4000-8000-000000000000", null, { gse: "check", vocabulary: "check" }); // validate the short ids before any write
  if (number !== pkg.meta.number) throw new Error(`${pkg.meta.key}: meta.number ${pkg.meta.number} does not match the key`);
  const book = BOOKS[bookKey];
  if (!book) throw new Error(`${pkg.meta.key}: unknown book key "${bookKey}"`);

  // Decide the article before any write.
  let action: ImportLessonResult["action"];
  let articleId: string | null = null;
  let reason: string | undefined;
  let articleSource: "db.new" | undefined;
  const existing = await db.select({ articleId: primaryBookLessons.articleId, package: primaryBookLessons.package }).from(primaryBookLessons).where(eq(primaryBookLessons.key, pkg.meta.key)).limit(1);
  if (pkg.db.new) {
    const injected = await db.select({ id: articles.id }).from(articles).where(eq(articles.id, pkg.db.new.articleId)).limit(1);
    if (injected[0]) {
      action = "linked-new";
      articleId = pkg.db.new.articleId;
      articleSource = "db.new";
      if (!dryRun && tagged) await replaceArticleLinks(db, pkg, articleId);
    } else {
      action = "unmapped";
      reason = "db.new.articleId not found";
    }
  } else if (existing[0] && isDbNewArticleSource(existing[0].package)) {
    action = "skipped";
    articleId = existing[0].articleId;
    articleSource = "db.new";
    reason = "lesson is linked by db.new; the package has no db.new; content not replaced";
  } else if (existing[0]?.articleId) {
    action = base.legacyArticleId ? "linked" : "new-article";
    articleId = existing[0].articleId;
    if (!dryRun && action === "new-article") await replaceArticleContent(db, pkg, articleId, newId);
    if (!dryRun && action === "linked" && tagged) await replaceArticleLinks(db, pkg, articleId);
  } else if (base.legacyArticleId) {
    const mapped = await db
      .select({ newId: primaryLegacyIdMap.newId })
      .from(primaryLegacyIdMap)
      .where(and(eq(primaryLegacyIdMap.tableName, LEGACY_ARTICLE_TABLE), eq(primaryLegacyIdMap.legacyId, base.legacyArticleId)))
      .limit(1);
    articleId = mapped[0]?.newId ?? null;
    action = articleId ? "linked" : "unmapped";
    if (!dryRun && articleId && tagged) await replaceArticleLinks(db, pkg, articleId);
  } else if (approved) {
    action = "new-article";
    articleId = newId();
    if (!dryRun) await insertArticle(db, pkg, articleId, newId);
  } else {
    action = "catalogue-only";
  }

  if (articleId === null && existing[0]?.articleId && isDbNewArticleSource(existing[0].package)) articleSource = "db.new";
  if (!dryRun) await upsertCatalogue(db, pkg, { bookKey, number, articleId, articleSource, sourceFile, book, approved, printLesson });
  return { ...base, action, articleId, printed: printLesson !== null, tagged: tagged && (action === "new-article" || action === "linked" || action === "linked-new"), ...(reason ? { reason } : {}) };
}

/**
 * Checks whether a stored lesson package records a link to the new database.
 * @param value The stored package JSON.
 * @returns Whether the package has the `db.new` source marker.
 */
function isDbNewArticleSource(value: unknown): boolean {
  return typeof value === "object" && value !== null && "articleSource" in value && value.articleSource === "db.new";
}

/**
 * Validates a Workbooks print file against the contract and against the package it belongs to.
 * @param file The print file path and parsed JSON.
 * @param key The package key the file must name.
 * @param workbooksCommit The Workbooks commit of the export, stored with the data.
 * @returns The validated print data.
 * @throws With the file path when the file breaks the contract or names another lesson.
 */
function parsePrintFile(file: { source: string; content: unknown }, key: string, workbooksCommit?: string): PrintLesson {
  const parsed = printLessonSchema.safeParse(workbooksCommit && file.content && typeof file.content === "object" ? { ...file.content, workbooksCommit } : file.content);
  if (!parsed.success) throw new Error(`${file.source}: invalid print data: ${parsed.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("; ")}`);
  if (parsed.data.packageKey !== key) throw new Error(`${file.source}: print data is for ${parsed.data.packageKey}, not ${key}`);
  return parsed.data;
}

/**
 * Inserts a new article with its questions and flashcard row in one transaction.
 * @param db The database.
 * @param pkg The package.
 * @param articleId The new article uuid.
 */
async function insertArticle(db: DB, pkg: LessonPackage, articleId: string, newId: () => string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(articles).values(toArticleRow(pkg, articleId));
    const rows = await insertQuestions(tx, pkg, articleId, newId);
    await insertLinks(tx, pkg, articleId, rows);
  });
}

/**
 * Updates an article this importer created earlier (a package edit after the first import) and
 * replaces its questions and flashcard row (field map rule Q-ORF-01).
 * @param db The database.
 * @param pkg The package.
 * @param articleId The article uuid.
 * @param newId Makes the question uuids.
 */
async function replaceArticleContent(db: DB, pkg: LessonPackage, articleId: string, newId: () => string): Promise<void> {
  const { id: _id, ...values } = toArticleRow(pkg, articleId);
  await db.transaction(async (tx) => {
    await tx.update(articles).set({ ...values, updatedAt: new Date() }).where(eq(articles.id, articleId));
    await tx.delete(multipleChoiceQuestions).where(eq(multipleChoiceQuestions.articleId, articleId));
    await tx.delete(shortAnswerQuestions).where(eq(shortAnswerQuestions.articleId, articleId));
    await tx.delete(longAnswerQuestions).where(eq(longAnswerQuestions.articleId, articleId));
    await tx.delete(sentencsAndWordsForFlashcards).where(eq(sentencsAndWordsForFlashcards.articleId, articleId));
    await deleteLinks(tx, articleId, true);
    const rows = await insertQuestions(tx, pkg, articleId, newId);
    await insertLinks(tx, pkg, articleId, rows);
  });
}

/**
 * Rewrites the article-level links (objectives, word nodes) of a linked legacy article. Its
 * question links are left to the backfill, which knows the legacy question ids.
 * @param db The database.
 * @param pkg The package.
 * @param articleId The mapped article uuid.
 */
async function replaceArticleLinks(db: DB, pkg: LessonPackage, articleId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await deleteLinks(tx, articleId, false);
    await insertLinks(tx, pkg, articleId, null);
  });
}

/**
 * Deletes an article's link rows before a rewrite.
 * @param tx The transaction.
 * @param articleId The article uuid.
 * @param withQuestions Also delete the question links (the importer owns them only for its own questions).
 */
async function deleteLinks(tx: Pick<DB, "delete">, articleId: string, withQuestions: boolean): Promise<void> {
  await tx.delete(primaryArticleObjectives).where(eq(primaryArticleObjectives.articleId, articleId));
  await tx.delete(primaryArticleWordNodes).where(eq(primaryArticleWordNodes.articleId, articleId));
  if (withQuestions) await tx.delete(primaryQuestionObjectives).where(eq(primaryQuestionObjectives.articleId, articleId));
}

/**
 * Inserts the link rows of an article; nothing when the package has no tags.
 * @param tx The transaction.
 * @param pkg The package.
 * @param articleId The article uuid.
 * @param rows The question rows written in this transaction, or null for a linked legacy article.
 */
async function insertLinks(tx: Pick<DB, "insert">, pkg: LessonPackage, articleId: string, rows: QuestionRows | null): Promise<void> {
  if (!hasTags(pkg)) return;
  const links = toTagRows(pkg, articleId, rows, { gse: GRAPH_RELEASE.gse.commit, vocabulary: GRAPH_RELEASE.vocabulary.commit });
  if (links.articleObjectives.length) await tx.insert(primaryArticleObjectives).values(links.articleObjectives);
  if (links.questionObjectives.length) await tx.insert(primaryQuestionObjectives).values(links.questionObjectives);
  if (links.wordNodes.length) await tx.insert(primaryArticleWordNodes).values(links.wordNodes);
}

/**
 * Inserts the question bank and the flashcard row of an article.
 * @param tx The transaction.
 * @param pkg The package.
 * @param articleId The article uuid.
 * @param newId Makes the question uuids.
 * @returns The question rows, with their ids.
 */
async function insertQuestions(tx: Pick<DB, "insert">, pkg: LessonPackage, articleId: string, newId: () => string): Promise<QuestionRows> {
  const rows = toQuestionRows(pkg, articleId, newId);
  if (rows.mcq.length) await tx.insert(multipleChoiceQuestions).values(rows.mcq);
  if (rows.saq.length) await tx.insert(shortAnswerQuestions).values(rows.saq);
  if (rows.laq.length) await tx.insert(longAnswerQuestions).values(rows.laq);
  await tx.insert(sentencsAndWordsForFlashcards).values(toFlashcardRow(pkg, articleId));
  return rows;
}

/**
 * Upserts the series, the book, and the lesson rows.
 * @param db The database.
 * @param pkg The package.
 * @param lesson The decided article id, the book, and the source path.
 */
async function upsertCatalogue(
  db: DB,
  pkg: LessonPackage,
  lesson: { bookKey: string; number: number; articleId: string | null; articleSource?: "db.new"; sourceFile: string; book: (typeof BOOKS)[string]; approved: boolean; printLesson: PrintLesson | null },
): Promise<void> {
  await db.transaction(async (tx) => {
    const [series] = await tx
      .insert(primaryBookSeries)
      .values({ key: lesson.book.seriesKey, name: lesson.book.seriesName })
      .onConflictDoUpdate({ target: primaryBookSeries.key, set: { name: lesson.book.seriesName } })
      .returning({ id: primaryBookSeries.id });
    const [book] = await tx
      .insert(primaryBooks)
      .values({ seriesId: series.id, key: lesson.bookKey, name: lesson.book.name, raLevel: pkg.meta.raLevel, cefrLevel: pkg.meta.cefrLevel })
      .onConflictDoUpdate({ target: primaryBooks.key, set: { name: lesson.book.name, updatedAt: new Date() } })
      .returning({ id: primaryBooks.id });
    const values = {
      bookId: book.id,
      number: lesson.number,
      key: pkg.meta.key,
      title: pkg.meta.title,
      articleId: lesson.articleId,
      legacyArticleId: legacyArticleIdOf(pkg),
      sourceFile: lesson.sourceFile,
      approved: lesson.approved,
      package: toLessonPackageJson(pkg, lesson.printLesson, lesson.articleSource),
      importedAt: new Date(),
    };
    const { articleId: _articleId, ...updateValues } = values;
    await tx.insert(primaryBookLessons).values(values).onConflictDoUpdate({
      target: primaryBookLessons.key,
      set: lesson.articleId === null ? updateValues : values,
    });
  });
}
