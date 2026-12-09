import { z } from "zod";

/** What the importer did with one lesson package. */
export const importLessonResultSchema = z.object({
  key: z.string(),
  title: z.string(),
  bookKey: z.string(),
  number: z.number().int(),
  /**
   * `new-article`: the article, its questions, and its flashcard row were inserted (approved package, no legacy article).
   * `linked`: the lesson points at the mapped legacy article (Tutor-read; not touched).
   * `linked-new`: the lesson points at an existing article named by `db.new`; the importer writes no article or question row.
   * `unmapped`: the legacy map does not know the article, or the new article is missing (reason `db.new.articleId not found`); a new lesson is stored without an article, but an existing link is kept.
   * `catalogue-only`: a draft package with no legacy article; the lesson is stored without an article until the review approves it.
   * `skipped`: the package is not a workbook lesson, or a `db.new`-linked lesson has no `db.new` block (reason `lesson is linked by db.new; the package has no db.new; content not replaced`).
   */
  action: z.enum(["new-article", "linked", "linked-new", "unmapped", "catalogue-only", "skipped"]),
  /** True when the Workbooks review approved the lesson. */
  approved: z.boolean(),
  articleId: z.string().nullable(),
  legacyArticleId: z.string().nullable(),
  /** True when the objective and vocabulary link rows were (or, in a dry run, would be) written. */
  tagged: z.boolean(),
  reason: z.string().optional(),
  /** True when the lesson row stores `package.printLesson` (a print file came with the package). */
  printed: z.boolean().default(false),
});
export type ImportLessonResult = z.infer<typeof importLessonResultSchema>;

/** The report of one import run. */
export const importReportSchema = z.object({
  dryRun: z.boolean(),
  lessons: z.array(importLessonResultSchema),
});
export type ImportReport = z.infer<typeof importReportSchema>;
