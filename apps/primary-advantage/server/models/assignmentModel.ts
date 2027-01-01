import { STUDENT_MCQ_COUNT, STUDENT_SAQ_COUNT, studentQuestionSet } from "@reading-advantage/domain/primary-books";
import {
  db,
  eq,
  and,
  or,
  isNull,
  desc,
  count,
} from '@reading-advantage/db';
import {
  classrooms,
  articles,
  assignments,
  studentAssignments,
  lessonProgress,
  articleActivityLogs,
} from '@reading-advantage/db';
import { getDueDateStatus } from "@reading-advantage/domain/assignments/due-date";
import { classroomTeachers } from '@reading-advantage/db';
import { currentUser } from "@/lib/session";
import { normalizeRole } from "@/lib/authorization";

interface createAssignmentData {
  classroomId: string;
  articleId: string;
  students: string[];
  name: string;
  description: string;
  dueDate: Date;
}

/**
 * Creates an article assignment for the authenticated teacher.
 * @param data The assignment fields.
 * @returns The created assignment result.
 */
export async function createAssignment(data: createAssignmentData) {
  try {
    const user = await currentUser();

    if (!user) {
      throw new Error("User is not authenticated");
    }

    const { classroomId, articleId, students, name, description, dueDate } =
      data;
    // Check if classroom exists
    const [classroom] = await db.select({ id: classrooms.id })
      .from(classrooms)
      .where(eq(classrooms.id, classroomId))
      .limit(1);

    if (!classroom) {
      throw new Error("Classroom not found");
    }

    // Check if article exists
    const [article] = await db.select({ id: articles.id })
      .from(articles)
      .where(eq(articles.id, articleId))
      .limit(1);

    if (!article) {
      throw new Error("Article not found");
    }

    // Check if assignment already exists for this classroom and article
    const [existingAssignment] = await db.select({ id: assignments.id })
      .from(assignments)
      .where(
        and(
          eq(assignments.classroomId, classroomId),
          eq(assignments.articleId, articleId),
        ),
      )
      .limit(1);

    if (existingAssignment) {
      throw new Error("Assignment already exists");
    }

    // Create assignment if it doesn't exist
    if (!existingAssignment) {
      await db.transaction(async (tx) => {
        const [assignment] = await tx.insert(assignments).values({
          classroomId,
          articleId,
          type: "ARTICLE",
          title: name,
          teacherId: user.id,
          teacherName: user.name,
          description,
          dueDate: endOfDay(new Date(dueDate)),
        }).returning();

        const studentAssignmentsData = students.map((studentId: string) => ({
          assignmentId: assignment.id,
          studentId,
          status: "NOT_STARTED",
        }));

        await tx.insert(studentAssignments).values(studentAssignmentsData);
      });

      return { success: true };
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to create assignment");
  }
}

interface GetStudentAssignmentsParams {
  studentId: string;
  page: number;
  limit: number;
  status?: string | null;
  dueDateFilter?: string | null;
  search?: string | null;
}

export async function getStudentAssignments(
  params: GetStudentAssignmentsParams,
) {
  try {
    const { studentId, page, limit, status, dueDateFilter, search } = params;

    // Build where clause
    const whereConditions: any[] = [eq(studentAssignments.studentId, studentId)];

    // Apply status filter
    if (status && status !== "all") {
      const statusValue = parseInt(status);
      if (statusValue === 0) {
        // Rows made by the app before 2026-10-21 have no status; they are not started.
        whereConditions.push(or(eq(studentAssignments.status, "NOT_STARTED"), isNull(studentAssignments.status)));
      } else if (statusValue === 1) {
        whereConditions.push(eq(studentAssignments.status, "IN_PROGRESS"));
      } else if (statusValue === 2) {
        whereConditions.push(eq(studentAssignments.status, "COMPLETED"));
      }
    }

    // Apply search filter on assignment name/description — implemented as
    // a manual post-filter to preserve Prisma's nested-where semantics.
    let searchTerm: string | null = null;
    if (search && search.trim() !== "") {
      searchTerm = search.trim();
    }

    // Get total count
    const [countRow] = await db.select({ value: count() })
      .from(studentAssignments)
      .where(and(...whereConditions));
    const totalCount = Number(countRow?.value ?? 0);

    // Get paginated assignments
    const assignmentsRows = await db.select({
      id: studentAssignments.id,
      assignmentId: studentAssignments.assignmentId,
      studentId: studentAssignments.studentId,
      status: studentAssignments.status,
      score: studentAssignments.score,
      startedAt: studentAssignments.startedAt,
      completedAt: studentAssignments.completedAt,
      createdAt: studentAssignments.createdAt,
      updatedAt: studentAssignments.updatedAt,
      // join assignment columns
      assignmentIdJoin: assignments.id,
      assignmentTitle: assignments.title,
      assignmentDescription: assignments.description,
      assignmentDueDate: assignments.dueDate,
      assignmentClassroomId: assignments.classroomId,
      assignmentTeacherId: assignments.teacherId,
      assignmentTeacherName: assignments.teacherName,
      assignmentArticleId: assignments.articleId,
      assignmentLessonId: assignments.lessonId,
      assignmentType: assignments.type,
      assignmentCreatedAt: assignments.createdAt,
      assignmentUpdatedAt: assignments.updatedAt,
    })
      .from(studentAssignments)
      .leftJoin(assignments, eq(assignments.id, studentAssignments.assignmentId))
      .where(and(...whereConditions))
      .orderBy(desc(studentAssignments.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);

    // Stitch nested assignment object for downstream code that depends on
    // the original Prisma `include: { assignment: true }` shape.
    let stitched = assignmentsRows.map((row) => ({
      id: row.id,
      assignmentId: row.assignmentId,
      studentId: row.studentId,
      status: row.status,
      score: row.score,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      assignment: row.assignmentIdJoin
        ? {
            id: row.assignmentIdJoin,
            title: row.assignmentTitle,
            description: row.assignmentDescription,
            dueDate: row.assignmentDueDate,
            classroomId: row.assignmentClassroomId,
            teacherId: row.assignmentTeacherId,
            teacherName: row.assignmentTeacherName,
            articleId: row.assignmentArticleId,
            lessonId: row.assignmentLessonId,
            type: row.assignmentType,
            createdAt: row.assignmentCreatedAt,
            updatedAt: row.assignmentUpdatedAt,
          }
        : null,
    }));

    // Apply search filter on assignment name/description
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      stitched = stitched.filter((sa) => {
        const a = sa.assignment;
        if (!a) return false;
        const title = (a.title ?? "").toLowerCase();
        const desc = (a.description ?? "").toLowerCase();
        return title.includes(term) || desc.includes(term);
      });
    }

    // Apply due date filter (client-side filter since it requires date comparison). The rule is
    // the one of the due chips: calendar days in Bangkok, so the whole due day is "today".
    if (dueDateFilter && dueDateFilter !== "all") {
      stitched = stitched.filter((sa) => {
        const { kind } = getDueDateStatus(sa.assignment?.dueDate);
        switch (dueDateFilter) {
          case "overdue":
            return kind === "overdue";
          case "today":
            return kind === "today";
          case "upcoming":
            return kind === "soon" || kind === "upcoming";
          default:
            return true;
        }
      });
    }

    // Calculate pagination
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return {
      assignments: stitched,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNextPage,
        hasPrevPage,
        limit,
      },
    };
  } catch (error) {
    console.error("Model Error - getStudentAssignments:", error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to get student assignments");
  }
}

/** Raised when the caller may not read an assignment of another school or class. */
export class AssignmentForbiddenError extends Error {
  constructor() {
    super("Forbidden");
    this.name = "AssignmentForbiddenError";
  }
}

export default async function getAssignmentById(id: string) {
  try {
    const user = await currentUser();
    if (!user) {
      throw new Error("User is not authenticated");
    }

    const [assignment] = await db.select().from(assignments)
      .where(eq(assignments.id, id))
      .limit(1);

    if (!assignment) {
      return null;
    }

    // Attach related entities that the Prisma include used to nest.
    const [article, classroom, saRows] = await Promise.all([
      db.select().from(articles).where(eq(articles.id, assignment.articleId as string)).limit(1),
      db.select().from(classrooms).where(eq(classrooms.id, assignment.classroomId)).limit(1),
      db.select().from(studentAssignments).where(
        and(
          eq(studentAssignments.assignmentId, id),
          eq(studentAssignments.studentId, user.id),
        ),
      ),
    ]);

    // Enforce tenancy: SYSTEM reads across schools; staff stay in their
    // school; students additionally need an enrollment row.
    const callerRole = normalizeRole(user.role);
    const classroomRow = classroom[0] as { schoolId?: string | null } | undefined;
    const callerSchool = user.schoolId as string | null | undefined;
    if (callerRole !== "SYSTEM") {
      if (
        callerSchool == null ||
        classroomRow?.schoolId == null ||
        classroomRow.schoolId !== callerSchool
      ) {
        throw new AssignmentForbiddenError();
      }
      if (callerRole === "STUDENT" && saRows.length === 0) {
        throw new AssignmentForbiddenError();
      }
      if (callerRole === "TEACHER") {
        // A teacher reads only the assignments of a class that the teacher teaches.
        const teacherId = (classroomRow as { teacherId?: string | null }).teacherId;
        if (teacherId !== user.id) {
          const [link] = await db.select({ id: classroomTeachers.id }).from(classroomTeachers)
            .where(and(eq(classroomTeachers.classroomId, assignment.classroomId), eq(classroomTeachers.teacherId, user.id)))
            .limit(1);
          if (!link) throw new AssignmentForbiddenError();
        }
      }
      if (
        callerRole !== "STUDENT" &&
        callerRole !== "TEACHER" &&
        callerRole !== "ADMIN"
      ) {
        throw new AssignmentForbiddenError();
      }
    }

    // Compose `article` with its sentence/word + question children — same
    // shape the Prisma include produced.
    let articleWithChildren: any = article[0] ?? null;
    if (articleWithChildren) {
      const aId = articleWithChildren.id;
      const [sentRows, mcRows, saQuestionRows, laRows] = await Promise.all([
        db.select().from(sentencsAndWordsForFlashcardsLocal).where(eq(sentencsAndWordsForFlashcardsLocal.articleId, aId)).limit(1),
        db.select().from(multipleChoiceQuestionsLocal).where(eq(multipleChoiceQuestionsLocal.articleId, aId)),
        db.select().from(shortAnswerQuestionsLocal).where(eq(shortAnswerQuestionsLocal.articleId, aId)),
        db.select().from(longAnswerQuestionsLocal).where(eq(longAnswerQuestionsLocal.articleId, aId)),
      ]);
      articleWithChildren = {
        ...articleWithChildren,
        // The lesson tasks read `[0]` of this list (the Prisma include shape); a row is not a list.
        sentencsAndWordsForFlashcard: sentRows,
        multipleChoiceQuestions: studentQuestionSet(mcRows, STUDENT_MCQ_COUNT),
        shortAnswerQuestions: studentQuestionSet(saQuestionRows, STUDENT_SAQ_COUNT),
        longAnswerQuestions: laRows,
      };
    }

    return {
      ...assignment,
      article: articleWithChildren,
      classroom: classroom[0] ?? null,
      AssignmentStudent: saRows,
    };
  } catch (error) {
    console.error("Model Error - getAssignmentById:", error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to get assignment by ID");
  }
}

// Local table aliases for the join tables used by getAssignmentById.
import {
  sentencsAndWordsForFlashcards as sentencsAndWordsForFlashcardsLocal,
  multipleChoiceQuestions as multipleChoiceQuestionsLocal,
  shortAnswerQuestions as shortAnswerQuestionsLocal,
  longAnswerQuestions as longAnswerQuestionsLocal,
} from '@reading-advantage/db';

/**
 * Updates a student's progress for one assigned article.
 * @param userId The student identifier.
 * @param assignmentId The assignment identifier.
 * @param articleId The assigned article identifier.
 * @param progress The completion percentage.
 * @param timeSpent The elapsed study time.
 * @returns The updated progress result.
 */
export async function updateUserLessonProgress(
  userId: string,
  assignmentId: string,
  articleId: string,
  progress: number,
  timeSpent: number,
) {
  try {
    const [existingUserLessonProgress] = await db.select().from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, userId),
          eq(lessonProgress.articleId, articleId),
          eq(lessonProgress.assignmentId, assignmentId),
        ),
      )
      .limit(1);

    if (existingUserLessonProgress) {
      if (progress !== 100) {
        await db.update(lessonProgress)
          .set({
            progress,
            timeSpent,
            updatedAt: new Date(),
          })
          .where(eq(lessonProgress.id, existingUserLessonProgress.id));
      } else {
        const completedAt = new Date();
        await db.transaction(async (tx) => {
          await tx.update(lessonProgress)
            .set({
              progress,
              timeSpent,
              status: "completed",
              isCompleted: true,
              completedAt,
              updatedAt: completedAt,
            })
            .where(eq(lessonProgress.id, existingUserLessonProgress.id));

          await tx.update(studentAssignments)
            .set({ status: "COMPLETED", completed: true, completedAt })
            .where(
              and(
                eq(studentAssignments.assignmentId, assignmentId),
                eq(studentAssignments.studentId, userId),
              ),
            );
        });
      }
    } else {
      const isCompleted = progress === 100;
      const completedAt = isCompleted ? new Date() : null;
      await db.transaction(async (tx) => {
        await tx.insert(lessonProgress).values({
          userId,
          lessonId: assignmentId,
          articleId,
          assignmentId,
          status: isCompleted ? "completed" : "in_progress",
          progress,
          timeSpent,
          isCompleted,
          completedAt,
        });

        await tx.update(studentAssignments)
          .set({
            status: isCompleted ? "COMPLETED" : "IN_PROGRESS",
            completed: isCompleted,
            completedAt,
          })
          .where(
            and(
              eq(studentAssignments.assignmentId, assignmentId),
              eq(studentAssignments.studentId, userId),
            ),
          );

        await tx.insert(articleActivityLogs).values({
          articleId,
          userId,
        });
      });
    }

    return { success: true };
  } catch (error) {
    console.error("Model Error - updateAssignmentById:", error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to update assignment by ID");
  }
}

export async function getUserLessonProgress(
  userId: string,
  assignmentId: string,
) {
  try {
    const [userLessonProgress] = await db.select().from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, userId),
          eq(lessonProgress.assignmentId, assignmentId),
        ),
      )
      .limit(1);

    // Return the empty first-step progress before the first save, like getStandaloneLessonProgress.
    if (!userLessonProgress) {
      return {
        progress: 0,
        timeSpent: 0,
        isCompleted: false,
      };
    }

    return userLessonProgress;
  } catch (error) {
    console.error("Model Error - getUserLessonProgress:", error);
    if (error instanceof Error) {
      throw error;
    }
  }
}

export async function getAssignmentActivityById(id: string, userId: string) {
  try {
    const [assignmentActivity] = await db.select({
      isSentenceMatchingCompleted: articleActivityLogs.isSentenceMatchingCompleted,
      isSentenceOrderingCompleted: articleActivityLogs.isSentenceOrderingCompleted,
      isSentenceWordOrderingCompleted: articleActivityLogs.isSentenceWordOrderingCompleted,
      isSentenceClozeTestCompleted: articleActivityLogs.isSentenceClozeTestCompleted,
    })
      .from(articleActivityLogs)
      .where(
        and(
          eq(articleActivityLogs.articleId, id),
          eq(articleActivityLogs.userId, userId),
        ),
      )
      .limit(1);

    // No row yet means no sentence activity is done (as getArticleActivity in lessonModel). A
    // lesson whose progress row has no activity row showed a load error at step 12 (PR, J6, 2026-10-21).
    return assignmentActivity ?? {
      isSentenceMatchingCompleted: false,
      isSentenceOrderingCompleted: false,
      isSentenceWordOrderingCompleted: false,
      isSentenceClozeTestCompleted: false,
    };
  } catch (error) {
    console.error("Model Error - getAssignmentActivityById:", error);
    if (error instanceof Error) {
      throw error;
    }
  }
}

// `endOfDay` is preserved via date-fns for parity with the Prisma version.
// The original file imported `endOfDay` directly; we keep that here.
import { endOfDay } from "date-fns";
