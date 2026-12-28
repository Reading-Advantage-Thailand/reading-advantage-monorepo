import type { AbstractIntlMessages } from "next-intl";

/** The id of a locale layout. A layout id names the nearest layout that owns a page. */
export type LayoutId =
  | "root"
  | "(admin)/admin"
  | "(auth)/auth"
  | "(host-proof)"
  | "(index)"
  | "(student)/level"
  | "(student)/settings"
  | "(student)/student"
  | "(system)/system"
  | "(teacher)/teacher"
  | "role-selection";

/** The shared client groups of the app shell and navigation. */
const SHELL = [
  "components.activeGoalsWidget",
  "components.localeSwitcher",
  "components.mainNav",
  "components.menu",
  "components.progressBarXp",
  "components.sidebarNav",
  "components.themeSwitcher",
  "components.userAccountNav",
] as const;

/**
 * The message paths that each layout adds for its client components.
 * A path has one to three segments. The root needs no group, and a child entry lists only its own additions.
 * The student entry holds the staff assignment child `pages.teacher.AssignmentPage` and no other teacher group.
 */
export const layoutNamespaces: Readonly<Record<LayoutId, readonly string[]>> = {
  root: [],
  "(admin)/admin": [
    "components.activeGoalsWidget",
    "components.adoptionWidget",
    "components.aiInsights",
    "components.alertCenter",
    "components.articleRecordsTable",
    "components.classRoster",
    "components.kpiCard",
    "components.localeSwitcher",
    "components.mainNav",
    "components.menu",
    "components.myStudent",
    "components.progressBarXp",
    "components.reports",
    "components.sidebarNav",
    "components.themeSwitcher",
    "components.userAccountNav",
    "components.widgetShell",
    "pages.admin",
    "pages.student",
    "pages.system",
  ],
  "(auth)/auth": ["components.signInError", "pages.signInForm"],
  "(host-proof)": [],
  "(index)": [
    "components.localeSwitcher",
    "components.mainNav",
    "components.menu",
    "components.themeSwitcher",
    "components.userAccountNav",
  ],
  "(student)/level": [
    "components.activeGoalsWidget",
    "components.levelTestChat",
    "components.localeSwitcher",
    "components.mainNav",
    "components.menu",
    "components.progressBarXp",
    "components.sidebarNav",
    "components.themeSwitcher",
    "components.userAccountNav",
    "components.widgetShell",
  ],
  "(student)/settings": [...SHELL],
  "(student)/student": [
    "components.activeGoalsWidget",
    "components.activityTimeline",
    "components.article",
    "components.articleCard",
    "components.articleContent",
    "components.articleRecordsTable",
    "components.assignmentNotification",
    "components.audioButton",
    "components.chatBot",
    "components.exportWorkbookButton",
    "components.flashcards",
    "components.history",
    "components.kpiCard",
    "components.laq",
    "components.localeSwitcher",
    "components.mainNav",
    "components.mcq",
    "components.menu",
    "components.progressBarXp",
    "components.questions",
    "components.rate",
    "components.rateChapter",
    "components.saq",
    "components.select",
    "components.sidebarNav",
    "components.storyChapterContent",
    "components.themeSwitcher",
    "components.userAccountNav",
    "components.widgetShell",
    "components.wordList",
    "pages.student",
    "pages.teacher.AssignmentPage",
    "selectType",
  ],
  "(system)/system": [
    "components.activeGoalsWidget",
    "components.activityCharts",
    "components.aiInsights",
    "components.article",
    "components.articleRecordsTable",
    "components.localeSwitcher",
    "components.mainNav",
    "components.menu",
    "components.modernActiveUsers",
    "components.modernLicenseUsage",
    "components.passages",
    "components.progressBarXp",
    "components.sidebarNav",
    "components.themeSwitcher",
    "components.userAccountNav",
    "pages.system",
    "pages.systemLicense",
    "pages.teacher",
    "selectType",
  ],
  "(teacher)/teacher": [
    "components.activeGoalsWidget",
    "components.aiInsights",
    "components.article",
    "components.articleRecordsTable",
    "components.assignmentNotificationDialog",
    "components.classAccuracyMetrics",
    "components.classActivityHeatmap",
    "components.classAlignmentMatrix",
    "components.classAssignmentFunnel",
    "components.classBatchActions",
    "components.classDashboardKpis",
    "components.classGenreEngagement",
    "components.classRoster",
    "components.classVelocityTable",
    "components.history",
    "components.kpiCard",
    "components.localeSwitcher",
    "components.mainNav",
    "components.menu",
    "components.myClasses",
    "components.myStudent",
    "components.passages",
    "components.progressBarXp",
    "components.reports",
    "components.sidebarNav",
    "components.themeSwitcher",
    "components.userAccountNav",
    "pages.student",
    "pages.teacher",
    "selectType",
  ],
  "role-selection": [...SHELL],
};

/**
 * Returns the message paths of one layout.
 * @param layout The layout id. A caller that bypasses the type can pass any string.
 * @returns The paths that the layout adds for its client components.
 * @throws When the id is not a key of `layoutNamespaces`. The message names the id and the valid ids.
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
 * @param messages The effective catalogue of one locale.
 * @param paths The dotted paths to keep. A path to an object keeps all its children. An absent path adds nothing.
 * @returns A new message tree with the selected paths only. An empty list gives an empty tree.
 */
export function selectMessages(
  messages: AbstractIntlMessages,
  paths: readonly string[],
): AbstractIntlMessages {
  return pick(messages, buildTree(paths));
}
