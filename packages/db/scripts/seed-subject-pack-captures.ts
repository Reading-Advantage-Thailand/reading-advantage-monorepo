/**
 * The capture seed for the subject skin packs (Task 4.1, track subject_skin_packs_20261215).
 *
 * It adds six finished assignments to the student `ploy` of the demo class `DEMO41`, so the
 * Math bridge and the Zhongwen painted signs show six lessons. Two capture assignments also get
 * a lesson progress row: task 3 for the lesson screen and task 10 for the vocabulary game.
 *
 * The Staff Preview mode shows no finished lesson, so the capture run uses the seeded account.
 * The script holds its own guard: it refuses NODE_ENV=production and a remote DATABASE_URL host
 * before it imports the database client. It imports nothing from scripts/seed-demo.ts, because
 * that file runs main() on import.
 *
 * Usage (from the database package folder; set DATABASE_URL in the shell, this folder loads no .env):
 *   pnpm --dir packages/db exec tsx scripts/seed-subject-pack-captures.ts
 */
import { and, eq, inArray } from "drizzle-orm";

/** The class code of the demo class in scripts/seed-demo.ts. */
const CLASS_CODE = "DEMO41";
/** The student username that the seed adds the finished lessons to. */
const STUDENT_USERNAME = "ploy";
/** The description marker of the assignment rows that this script owns. */
const CAPTURE_MARKER = "subject-skin-pack-capture";
/** The six assignment titles. */
const ASSIGNMENT_TITLES = [
  "Capture lesson 1",
  "Capture lesson 2",
  "Capture lesson 3",
  "Capture lesson 4",
  "Capture lesson 5",
  "Capture lesson 6",
] as const;
/** The lesson progress of task 3 (First Reading): round(3 / 14 * 100) = 21. */
const TASK_3_PROGRESS = 21;
/** The lesson progress of task 10 (Vocabulary Matching): round(10 / 14 * 100) = 71. */
const TASK_10_PROGRESS = 71;

/**
 * Refuses a production run or a remote database host before the script touches a database.
 * @param env The environment to check.
 * @throws When NODE_ENV is production, the URL is missing, or the host is not local.
 */
export function assertCaptureSeedAllowed(env: Record<string, string | undefined>): void {
  if (env.NODE_ENV === "production") throw new Error("the capture seed refuses NODE_ENV=production");
  const connectionString = env.DATABASE_URL;
  if (!connectionString) throw new Error("set DATABASE_URL");
  for (const [name, value] of [
    ["DATABASE_URL", connectionString],
    ["DIRECT_DATABASE_URL", env.DIRECT_DATABASE_URL],
  ] as const) {
    if (!value) continue;
    let host: string;
    try {
      host = new URL(value).hostname;
    } catch {
      throw new Error(`the capture seed refuses a malformed ${name}`);
    }
    const local = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
    if (!local) throw new Error(`the capture seed refuses the database host "${host}"; only a local host is allowed`);
  }
}

/**
 * Seeds the six finished capture assignments and their progress rows.
 * @returns A summary of the rows written.
 */
async function seedCaptures() {
  const { db } = await import("@reading-advantage/db");
  const { assignments, articles, classroomStudents, classrooms, lessonProgress, primaryBookLessons, primaryBooks, schools, studentAssignments, users } =
    await import("@reading-advantage/db/schema");
  const [klass] = await db
    .select({
      id: classrooms.id,
      name: classrooms.name,
      classCode: classrooms.classCode,
      schoolId: classrooms.schoolId,
      teacherId: classrooms.teacherId,
      schoolName: schools.name,
    })
    .from(classrooms)
    .leftJoin(schools, eq(schools.id, classrooms.schoolId))
    .where(eq(classrooms.classCode, CLASS_CODE))
    .limit(1);
  if (!klass) throw new Error(`class ${CLASS_CODE} is missing; run pnpm --dir apps/primary-advantage seed:demo first`);
  const [student] = await db
    .select({ id: users.id, username: users.username, name: users.name, schoolId: users.schoolId })
    .from(users)
    .innerJoin(classroomStudents, eq(classroomStudents.studentId, users.id))
    .where(and(eq(users.username, STUDENT_USERNAME), eq(classroomStudents.classroomId, klass.id)))
    .limit(1);
  if (!student) throw new Error(`student ${STUDENT_USERNAME} is not in the demo class ${CLASS_CODE}; run seed:demo first`);
  const [teacher] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, klass.teacherId)).limit(1);

  const bookRows = await db
    .select({ number: primaryBookLessons.number, articleId: primaryBookLessons.articleId })
    .from(primaryBookLessons)
    .innerJoin(primaryBooks, eq(primaryBooks.id, primaryBookLessons.bookId))
    .where(and(eq(primaryBooks.key, "o2"), inArray(primaryBookLessons.number, [1, 2, 3, 4, 5, 7])))
    .orderBy(primaryBookLessons.number);
  const lessonArticles = bookRows.map((row) => row.articleId).filter((id): id is string => Boolean(id));
  if (lessonArticles.length < ASSIGNMENT_TITLES.length) throw new Error("the o2 book holds fewer than six articles; import the lesson packages first");
  const articleIds = lessonArticles.slice(0, ASSIGNMENT_TITLES.length);
  const articleTitles = new Map(
    (await db.select({ id: articles.id, title: articles.title }).from(articles).where(inArray(articles.id, articleIds))).map((row) => [row.id, row.title]),
  );

  const existing = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(and(eq(assignments.classroomId, klass.id), eq(assignments.description, CAPTURE_MARKER)));
  if (existing.length > 0) {
    const ids = existing.map((row) => row.id);
    await db.delete(assignments).where(inArray(assignments.id, ids));
  }

  const now = new Date();
  const written: { assignmentId: string; articleId: string; title: string; progress?: number }[] = [];
  for (let index = 0; index < ASSIGNMENT_TITLES.length; index += 1) {
    const articleId = articleIds[index];
    const [assignment] = await db
      .insert(assignments)
      .values({
        title: ASSIGNMENT_TITLES[index],
        classroomId: klass.id,
        teacherId: klass.teacherId,
        teacherName: teacher?.name ?? null,
        articleId,
        type: "ARTICLE",
        description: CAPTURE_MARKER,
        dueDate: now,
      })
      .returning({ id: assignments.id });
    await db.insert(studentAssignments).values({
      assignmentId: assignment.id,
      studentId: student.id,
      completed: true,
      status: "COMPLETED",
      score: 100,
      startedAt: now,
      completedAt: now,
    });
    const progress = index === 0 ? TASK_3_PROGRESS : index === 1 ? TASK_10_PROGRESS : undefined;
    if (progress !== undefined) {
      await db.insert(lessonProgress).values({
        userId: student.id,
        lessonId: assignment.id,
        articleId,
        assignmentId: assignment.id,
        status: "in_progress",
        progress,
        timeSpent: 120,
        isCompleted: false,
      });
    }
    written.push({ assignmentId: assignment.id, articleId, title: articleTitles.get(articleId) ?? "", progress });
  }

  return {
    school: { id: klass.schoolId, name: klass.schoolName },
    classroom: { id: klass.id, name: klass.name, classCode: klass.classCode },
    student: { id: student.id, username: student.username, name: student.name },
    finishedAssignments: written.length,
    assignments: written,
  };
}

/** Entry point: checks the guard, then seeds the capture rows. */
async function main(): Promise<void> {
  assertCaptureSeedAllowed(process.env);
  const summary = await seedCaptures();
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
