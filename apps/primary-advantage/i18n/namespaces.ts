import type { AbstractIntlMessages } from "next-intl";

/** The id of a locale layout. A layout id names the nearest layout that owns a page. */
export type LayoutId =
  | "root"
  | "(index)"
  | "(student)/settings"
  | "(student)/student"
  | "[...not-found]"
  | "admin"
  | "auth"
  | "system"
  | "teacher";

/**
 * The message paths that each layout adds for its client components.
 * A path has one or two segments. The root entry serves every route, and a child entry lists only its own additions.
 * The student entry holds `TeacherStudents` for the report level card and no other staff group.
 */
export const layoutNamespaces: Readonly<Record<LayoutId, readonly string[]>> = {
  "root": [
    "Error",
    "LocaleSwitcher",
    "NotFound",
    "Overall",
  ],
  "(index)": [
    "AppShell",
    "MainNav",
    "StudentView",
  ],
  "(student)/settings": [
    "AppShell",
    "Help",
    "MainNav",
    "PwaInstall",
    "Settings",
    "Sidebar",
    "StudentView",
  ],
  "(student)/student": [
    "ApkHost",
    "AppShell",
    "Assignment",
    "Avatar",
    "ChibiIntro",
    "Components",
    "Flashcards",
    "Help",
    "Leaderboard",
    "Lesson.Introduction",
    "Lesson.PreviewVocabulary",
    "Lesson.Reading",
    "Lesson.SentenceActivities",
    "Lesson.SentenceCollection",
    "Lesson.Summary",
    "Lesson.VocabularyFlashcards",
    "Lesson.VocabularyMatching",
    "Lesson.actions",
    "Lesson.error",
    "Lesson.lockedStep",
    "Lesson.progress",
    "Lesson.rail",
    "Lesson.saveError",
    "Lesson.saveErrorHint",
    "Lesson.tasks",
    "LessonCloze",
    "LessonGames",
    "LessonLanguageQuestion",
    "LessonMCQ",
    "LessonSAQ",
    "MainNav",
    "PwaInstall",
    "Quest",
    "Question",
    "ReadList",
    "Reedy",
    "Reports.activityType",
    "Reports.activityheatmap",
    "Reports.activityprogress",
    "Reports.attemptTag",
    "Reports.completed",
    "Reports.dateRange",
    "Reports.groupBy",
    "Reports.groupGenre",
    "Reports.groupSubgenre",
    "Reports.groupType",
    "Reports.inProgress",
    "Reports.level",
    "Reports.loadError",
    "Reports.loadErrorHint",
    "Reports.noActivity",
    "Reports.noActivityHint",
    "Reports.noReading",
    "Reports.noReadingHint",
    "Reports.noXp",
    "Reports.noXpHint",
    "Reports.noXpOverall",
    "Reports.readingstatschart",
    "Reports.recentactivity",
    "Reports.showAllActivity",
    "Reports.xpearned",
    "Reports.xpoverall",
    "RpgRewards",
    "SentenceFlashcards",
    "SentencesPage.clozeTestGame",
    "SentencesPage.manage",
    "SentencesPage.matchingGame",
    "SentencesPage.orderWordGame",
    "SentencesPage.sentenceOrder",
    "SentencesPage.sentencesCard",
    "Sidebar",
    "Stories",
    "StoryGames",
    "StudentAssignments",
    "StudentGames",
    "StudentHistory",
    "StudentView",
    "TaskLanguageQuestions",
    "TeacherStudents",
    "VocabularyPage",
    "WordList",
  ],
  "[...not-found]": [
    "AppShell",
    "MainNav",
    "StudentView",
  ],
  "admin": [
    "Admin",
    "AdminDashboard",
    "AdminStudents",
    "AdminTeachers",
    "AppShell",
    "Help",
    "ImportData",
    "MainNav",
    "PwaInstall",
    "Sidebar",
    "StudentView",
    "TeacherCreateClass",
  ],
  "auth": [
    "AuthPage",
    "Help",
    "StudentPictures",
    "StudentSignIn",
  ],
  "system": [
    "AppShell",
    "Help",
    "LicenseForm",
    "MainNav",
    "PwaInstall",
    "SchoolForm",
    "Sidebar",
    "StudentView",
    "SystemDashboard",
  ],
  "teacher": [
    "ApkHost",
    "AppShell",
    "ClassAvatars",
    "ClassLogin",
    "Components",
    "Help",
    "Lesson.Introduction",
    "Lesson.PreviewVocabulary",
    "Lesson.Reading",
    "Lesson.SentenceActivities",
    "Lesson.SentenceCollection",
    "Lesson.Summary",
    "Lesson.VocabularyFlashcards",
    "Lesson.VocabularyMatching",
    "Lesson.actions",
    "Lesson.lockedStep",
    "Lesson.progress",
    "Lesson.rail",
    "Lesson.saveError",
    "Lesson.saveErrorHint",
    "Lesson.tasks",
    "LessonCloze",
    "LessonGames",
    "LessonLanguageQuestion",
    "LessonMCQ",
    "LessonSAQ",
    "MainNav",
    "PwaInstall",
    "Quest",
    "Question",
    "Reedy",
    "Reports.activityType",
    "Reports.activityheatmap",
    "Reports.activityprogress",
    "Reports.attemptTag",
    "Reports.completed",
    "Reports.dateRange",
    "Reports.groupBy",
    "Reports.groupGenre",
    "Reports.groupSubgenre",
    "Reports.groupType",
    "Reports.inProgress",
    "Reports.level",
    "Reports.noActivity",
    "Reports.noActivityHint",
    "Reports.noReading",
    "Reports.noReadingHint",
    "Reports.noXp",
    "Reports.noXpHint",
    "Reports.noXpOverall",
    "Reports.progress",
    "Reports.readingstatschart",
    "Reports.recentactivity",
    "Reports.showAllActivity",
    "Reports.xpearned",
    "Reports.xpoverall",
    "RpgRewards",
    "SentenceFlashcards",
    "SentencesPage.clozeTestGame",
    "SentencesPage.matchingGame",
    "SentencesPage.orderWordGame",
    "SentencesPage.sentenceOrder",
    "SentencesPage.sentencesCard",
    "Sidebar",
    "StoryGames",
    "StudentPictures",
    "StudentView",
    "TaskLanguageQuestions",
    "Teacher.AssignmentDashboard",
    "Teacher.Assignments",
    "Teacher.ClassroomNavigation",
    "Teacher.ClassroomSelector",
    "Teacher.EnhancedClassRoster",
    "Teacher.Enrollment",
    "Teacher.StudentEnrollmentButton",
    "TeacherAssignments",
    "TeacherClass",
    "TeacherCreateClass",
    "TeacherHome",
    "TeacherMyClasses",
    "TeacherStudents",
    "TeacherUi.classBook",
    "TeacherUi.due",
    "TeacherUi.startClass",
    "TeacherUi.startClassFor",
    "VocabularyPage",
    "teacher",
  ],
};

/**
 * Looks up the message paths of one layout and rejects an id outside the plan table.
 * @param layout The layout id that a provider names.
 * @returns The paths that this layout selects.
 * @throws When the id is not a key of the layout map. The message lists the valid ids.
 */
export function namespacesFor(layout: string): readonly string[] {
  if (!Object.prototype.hasOwnProperty.call(layoutNamespaces, layout)) {
    throw new Error(`unknown layout id: ${layout}; valid ids: ${Object.keys(layoutNamespaces).join(", ")}`);
  }
  return layoutNamespaces[layout as LayoutId];
}

type Node = { whole: boolean; children: Map<string, Node> };

const isObject = (value: unknown): value is AbstractIntlMessages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Builds a prefix tree of dotted paths. A node marked whole selects its entire subtree. */
function buildTree(paths: readonly string[]): Node {
  const root: Node = { whole: false, children: new Map() };
  for (const path of paths) {
    let node = root;
    for (const segment of path.split(".")) {
      let next = node.children.get(segment);
      if (!next) node.children.set(segment, (next = { whole: false, children: new Map() }));
      node = next;
    }
    node.whole = true;
  }
  return root;
}

/** Copies the selected part of one message level in catalogue key order. Absent paths are skipped. */
function pick(messages: AbstractIntlMessages, node: Node): AbstractIntlMessages {
  const out: AbstractIntlMessages = {};
  for (const [key, value] of Object.entries(messages)) {
    const child = node.children.get(key);
    if (!child) continue;
    if (child.whole) out[key] = value;
    else if (isObject(value)) {
      const part = pick(value, child);
      if (Object.keys(part).length > 0) out[key] = part;
    }
  }
  return out;
}

/**
 * Selects the messages under a list of dotted paths and keeps the catalogue key order.
 * @param messages The effective catalogue of one locale, after the public fallback.
 * @param paths The dotted paths to keep. A path to an object keeps all its children. An absent path adds nothing.
 * @returns A new message tree with the selected paths only. An empty list gives an empty tree.
 */
export function selectMessages(
  messages: AbstractIntlMessages,
  paths: readonly string[],
): AbstractIntlMessages {
  return pick(messages, buildTree(paths));
}
