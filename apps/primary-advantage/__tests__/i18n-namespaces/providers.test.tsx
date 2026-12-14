// @vitest-environment jsdom
/**
 * FR-4 provider harness for Primary (Task 1.3: the original providers and the full controls).
 *
 * The harness resolves the real async root layout and renders its provider in jsdom. It compares explicit
 * root selection with the full effective catalogue. The request config applies the `vi` public overlay.
 * Catalogues, fallback, client hooks and provider stay real. With `I18N_CAPTURE_DIR` set, the run writes
 * `captured-primary.json` for
 * `$T/measure.mjs`. Without it, the run writes no file. Tasks 3.1 and 3.3 add the split-provider titles.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider, useLocale, useMessages, useTimeZone, useTranslations } from "next-intl";
import { APP_ROOT, PRIMARY_SCAN_CONFIG, groupPaths, scanPrimaryApp } from "../../test-support/i18n-namespaces/scan";
import { chainFaults, mergeAdapter, mutateDiagnostic, mutateGaps, mutateProps, mutateTree } from "../../test-support/i18n-namespaces/mutation-fixtures";

const REQUEST_STATE = vi.hoisted(() => ({ locale: "en" }));

vi.mock("next-intl/server", () => ({
  getRequestConfig: (create: unknown) => create,
  getTranslations: vi.fn(),
  getMessages: async () => {
    const { default: config } = await import("@/i18n/request") as { default: RequestConfigFn };
    return (await config({ requestLocale: Promise.resolve(REQUEST_STATE.locale) })).messages;
  },
}));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "--font-test", className: "font-test" }) }));
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "--font-test", className: "font-test" });
  return { Cabin_Sketch: font, Inter: font, Noto_Sans_Thai: font, Quicksand: font };
});
vi.mock("@/components/providers/session-provider", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/providers/theme-provider", () => ({ ThemeProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/providers/query-provider", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("nuqs/adapters/next/app", () => ({ NuqsAdapter: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/hooks/use-layout", () => ({ LayoutProvider: ({ children }: { children: ReactNode }) => children }));

import requestConfig from "@/i18n/request";
import { PUBLIC_NAMESPACES } from "@/i18n/public-fallback";
import { LocaleProvider } from "@/components/providers/locale-provider";
import RootLayout from "@/app/[locale]/layout";

const LOCALE_DIR = join(APP_ROOT, "app/[locale]");
const LOCALES = ["en", "th", "cn", "tw", "vi"] as const;
type Locale = (typeof LOCALES)[number];

const PRIMARY_RECORDED_GAPS = {
  "en": [
    "components.activityCharts.daily.activity",
    "components.activityCharts.daily.empty",
    "components.activityCharts.engagement.empty",
    "components.activityCharts.engagement.sessions",
    "components.activityCharts.engagement.users",
    "components.activityCharts.errors.unableToLoad",
    "components.alertCenter.critical",
    "components.assignmentNotificationDialog.days",
    "pages.admin.dashboard.widgets.teacherEffectiveness.noData",
    "pages.student.lessonPage.audio unavailable",
    "pages.teacher.dashboardPage.classOverview.atRiskIndicator",
    "pages.teacher.dashboardPage.classOverview.class",
    "pages.teacher.dashboardPage.classOverview.classes",
    "pages.teacher.dashboardPage.classOverview.of",
    "pages.teacher.dashboardPage.classOverview.searchClasses",
    "pages.teacher.dashboardPage.classOverview.sortByClassName",
    "pages.teacher.dashboardPage.classOverview.tableName",
    "pages.teacher.dashboardPage.kpis.active30d",
    "pages.teacher.dashboardPage.kpis.assignmentsWithIncompleteWork",
    "pages.teacher.dashboardPage.kpis.averageLevelTooltip",
    "pages.teacher.dashboardPage.kpis.class",
    "pages.teacher.dashboardPage.kpis.classes",
    "pages.teacher.dashboardPage.kpis.managing",
    "pages.teacher.dashboardPage.kpis.of",
    "pages.teacher.dashboardPage.kpis.pendingAssignments",
    "pages.teacher.dashboardPage.kpis.pendingAssignmentsTooltip"
  ],
  "th": [
    "components.activityCharts.daily.activity",
    "components.activityCharts.daily.empty",
    "components.activityCharts.engagement.empty",
    "components.activityCharts.engagement.sessions",
    "components.activityCharts.engagement.users",
    "components.activityCharts.errors.unableToLoad",
    "components.alertCenter.critical",
    "components.assignmentNotificationDialog.days",
    "pages.admin.dashboard.widgets.teacherEffectiveness.noData",
    "pages.student.lessonPage.audio unavailable",
    "pages.teacher.dashboardPage.classOverview.atRiskIndicator",
    "pages.teacher.dashboardPage.classOverview.class",
    "pages.teacher.dashboardPage.classOverview.classes",
    "pages.teacher.dashboardPage.classOverview.of",
    "pages.teacher.dashboardPage.classOverview.searchClasses",
    "pages.teacher.dashboardPage.classOverview.sortByClassName",
    "pages.teacher.dashboardPage.classOverview.tableName",
    "pages.teacher.dashboardPage.kpis.active30d",
    "pages.teacher.dashboardPage.kpis.assignmentsWithIncompleteWork",
    "pages.teacher.dashboardPage.kpis.averageLevelTooltip",
    "pages.teacher.dashboardPage.kpis.class",
    "pages.teacher.dashboardPage.kpis.classes",
    "pages.teacher.dashboardPage.kpis.managing",
    "pages.teacher.dashboardPage.kpis.of",
    "pages.teacher.dashboardPage.kpis.pendingAssignments",
    "pages.teacher.dashboardPage.kpis.pendingAssignmentsTooltip"
  ],
  "cn": [
    "components.activeGoalsWidget.createFirst",
    "components.activeGoalsWidget.daysLeft",
    "components.activeGoalsWidget.description",
    "components.activeGoalsWidget.dueToday",
    "components.activeGoalsWidget.emptyDescription",
    "components.activeGoalsWidget.highPriority",
    "components.activeGoalsWidget.loading",
    "components.activeGoalsWidget.onTrack",
    "components.activeGoalsWidget.overdue",
    "components.activeGoalsWidget.title",
    "components.activityCharts",
    "components.activityCharts.daily.activity",
    "components.activityCharts.daily.description",
    "components.activityCharts.daily.empty",
    "components.activityCharts.daily.title",
    "components.activityCharts.description",
    "components.activityCharts.engagement.description",
    "components.activityCharts.engagement.empty",
    "components.activityCharts.engagement.sessions",
    "components.activityCharts.engagement.title",
    "components.activityCharts.engagement.users",
    "components.activityCharts.errors.unableToLoad",
    "components.activityCharts.events.activity",
    "components.activityCharts.events.assignment",
    "components.activityCharts.events.practice",
    "components.activityCharts.events.reading",
    "components.activityCharts.events.srsPractice",
    "components.activityCharts.heatmap.description",
    "components.activityCharts.heatmap.range.30d",
    "components.activityCharts.heatmap.range.7d",
    "components.activityCharts.heatmap.range.90d",
    "components.activityCharts.heatmap.range.all",
    "components.activityCharts.heatmap.title",
    "components.activityCharts.legend.less",
    "components.activityCharts.legend.more",
    "components.activityCharts.time.daysAgo",
    "components.activityCharts.time.hoursAgo",
    "components.activityCharts.time.justNow",
    "components.activityCharts.time.minutesAgo",
    "components.activityCharts.timeline.allTypes",
    "components.activityCharts.timeline.description",
    "components.activityCharts.timeline.empty",
    "components.activityCharts.timeline.filterByType",
    "components.activityCharts.timeline.pagination.next",
    "components.activityCharts.timeline.pagination.of",
    "components.activityCharts.timeline.pagination.page",
    "components.activityCharts.timeline.pagination.previous",
    "components.activityCharts.timeline.pagination.showing",
    "components.activityCharts.timeline.table.activity",
    "components.activityCharts.timeline.table.description",
    "components.activityCharts.timeline.table.time",
    "components.activityCharts.timeline.table.type",
    "components.activityCharts.timeline.table.user",
    "components.activityCharts.timeline.title",
    "components.activityCharts.title",
    "components.activityCharts.types.achievement",
    "components.activityCharts.types.assessment",
    "components.activityCharts.types.practice",
    "components.activityCharts.types.reading",
    "components.activityTimeline",
    "components.activityTimeline.clearFilters",
    "components.activityTimeline.emptyDescription",
    "components.activityTimeline.emptyTitle",
    "components.activityTimeline.errorLoading",
    "components.activityTimeline.labels.completed",
    "components.activityTimeline.srEventSuffix",
    "components.activityTimeline.srSummaryMid",
    "components.activityTimeline.srSummaryStart",
    "components.activityTimeline.srSummaryTo",
    "components.activityTimeline.summary",
    "components.activityTimeline.timeframe.30d",
    "components.activityTimeline.timeframe.7d",
    "components.activityTimeline.timeframe.90d",
    "components.activityTimeline.title",
    "components.adoptionWidget",
    "components.adoptionWidget.description",
    "components.adoptionWidget.empty",
    "components.adoptionWidget.item.activeStudents",
    "components.adoptionWidget.item.avgXp",
    "components.adoptionWidget.summary.activeInTimeframe",
    "components.adoptionWidget.summary.title",
    "components.adoptionWidget.timeframe.30d",
    "components.adoptionWidget.timeframe.7d",
    "components.adoptionWidget.timeframe.90d",
    "components.adoptionWidget.title",
    "components.adoptionWidget.view.cefr",
    "components.adoptionWidget.view.grade",
    "components.aiInsights.actions.done",
    "components.aiInsights.insights.description",
    "components.aiInsights.insights.empty",
    "components.aiInsights.insights.title",
    "components.aiInsights.suggestions.actionItems",
    "components.aiInsights.suggestions.description",
    "components.aiInsights.suggestions.empty",
    "components.aiInsights.suggestions.impact",
    "components.aiInsights.suggestions.title",
    "components.aiInsights.toast.actionError.description",
    "components.aiInsights.toast.actionError.title",
    "components.aiInsights.toast.actionRecorded.description",
    "components.aiInsights.toast.actionRecorded.title",
    "components.aiInsights.toast.dismiss.description",
    "components.aiInsights.toast.dismiss.title",
    "components.aiInsights.toast.dismissError.description",
    "components.aiInsights.toast.dismissError.title",
    "components.aiInsights.toast.refreshed.description",
    "components.aiInsights.toast.refreshed.title",
    "components.alertCenter.critical",
    "components.article",
    "components.article.appoveButton",
    "components.article.deleteButton",
    "components.article.printButton",
    "components.articleCard.cefrLevel",
    "components.articleCard.raLevel",
    "components.articleContent.openvoicebutton",
    "components.articleContent.saveToFlashcard",
    "components.articleContent.translateButton.close",
    "components.articleContent.translateButton.open",
    "components.articleRecordsTable.next",
    "components.articleRecordsTable.previous",
    "components.articleRecordsTable.search",
    "components.articleRecordsTable.select",
    "components.assignmentNotificationDialog.days",
    "components.audioButton.pause",
    "components.audioButton.play",
    "components.chatBot.errorFetchInitialQuestion",
    "components.chatBot.errorFetchResponse",
    "components.classAssignmentFunnel.needAttention",
    "components.classAssignmentFunnel.needAttentionPlural",
    "components.classAssignmentFunnel.notStarted",
    "components.classGenreEngagement.labels.xp",
    "components.classGenreEngagement.moreGenres",
    "components.classRoster.actions",
    "components.classRoster.addNewStudent.addStudent",
    "components.classRoster.addNewStudent.description",
    "components.classRoster.addNewStudent.email",
    "components.classRoster.addNewStudent.placeholder",
    "components.classRoster.addNewStudent.saveButton",
    "components.classRoster.addNewStudent.title",
    "components.classRoster.addNewStudent.toast.emailNotFound",
    "components.classRoster.addNewStudent.toast.emailNotFoundDescription",
    "components.classRoster.addNewStudent.toast.errorAddStudent",
    "components.classRoster.addNewStudent.toast.errorAddStudentDescription",
    "components.classRoster.addNewStudent.toast.studentAlreadyInClass",
    "components.classRoster.addNewStudent.toast.studentAlreadyInClassDescription",
    "components.classRoster.addNewStudent.toast.successAddStudent",
    "components.classRoster.addNewStudent.toast.successAddStudentDescription",
    "components.classRoster.addNewStudent.warning",
    "components.classRoster.addStudentButton",
    "components.classRoster.history",
    "components.classRoster.lastActivity",
    "components.classRoster.name",
    "components.classRoster.noStudent",
    "components.classRoster.search",
    "components.classRoster.title",
    "components.classVelocityTable.description",
    "components.classVelocityTable.errorUnableToLoad",
    "components.classVelocityTable.labels.articlesPerDay",
    "components.classVelocityTable.labels.articlesPerMonth",
    "components.classVelocityTable.labels.trend",
    "components.classVelocityTable.noActivity",
    "components.classVelocityTable.noActivityDetails",
    "components.classVelocityTable.noData",
    "components.classVelocityTable.stats.min",
    "components.classVelocityTable.stats.totalArticles",
    "components.classVelocityTable.stats.totalTime",
    "components.classVelocityTable.stats.totalWords",
    "components.classVelocityTable.title",
    "components.classVelocityTable.trend.down",
    "components.classVelocityTable.trend.stable",
    "components.classVelocityTable.trend.up",
    "components.exportWorkbookButton.buttonText",
    "components.exportWorkbookButton.error",
    "components.exportWorkbookButton.exporting",
    "components.history.record.columns",
    "components.history.record.search",
    "components.history.record.status",
    "components.history.record.title",
    "components.history.record.updated_at",
    "components.history.reminder.date",
    "components.history.reminder.status",
    "components.history.reminder.title",
    "components.laq.cancelButton",
    "components.laq.description",
    "components.laq.descriptionFailure",
    "components.laq.descriptionLoading",
    "components.laq.descriptionSuccess",
    "components.laq.elapsedTime",
    "components.laq.feedbackButton",
    "components.laq.feedbackModal.areaforimpovement",
    "components.laq.feedbackModal.clarityandcoherence",
    "components.laq.feedbackModal.complexityandstructure",
    "components.laq.feedbackModal.contentanddevelopment",
    "components.laq.feedbackModal.examplerevisions",
    "components.laq.feedbackModal.examples",
    "components.laq.feedbackModal.feedbackoverall",
    "components.laq.feedbackModal.feedbackwritting",
    "components.laq.feedbackModal.finalfeedback",
    "components.laq.feedbackModal.getXP",
    "components.laq.feedbackModal.grammar",
    "components.laq.feedbackModal.nextStep",
    "components.laq.feedbackModal.reviseResponse",
    "components.laq.feedbackModal.score",
    "components.laq.feedbackModal.strength",
    "components.laq.feedbackModal.suggestions",
    "components.laq.feedbackModal.vocabulary",
    "components.laq.practiceButton",
    "components.laq.submitButton",
    "components.laq.successButton",
    "components.laq.title",
    "components.levelTestChat.congratulations",
    "components.levelTestChat.congratulationsDescription",
    "components.levelTestChat.description",
    "components.levelTestChat.getStartedButton",
    "components.levelTestChat.heading",
    "components.levelTestChat.hint",
    "components.levelTestChat.inputPlaceholder",
    "components.levelTestChat.restartButton",
    "components.levelTestChat.saving",
    "components.levelTestChat.skipButton",
    "components.levelTestChat.skipPrompt",
    "components.levelTestChat.skipWarning",
    "components.levelTestChat.skippedMessage",
    "components.levelTestChat.toast.assessmentError",
    "components.levelTestChat.toast.endingTestEarly",
    "components.levelTestChat.toast.errorDescription",
    "components.levelTestChat.toast.errorTitle",
    "components.levelTestChat.toast.initError",
    "components.levelTestChat.toast.sendError",
    "components.levelTestChat.toast.skipError",
    "components.levelTestChat.toast.successUpdate",
    "components.levelTestChat.toast.successUpdateDescription",
    "components.levelTestChat.toast.tooManySkips",
    "components.levelTestChat.yourCefrLevel",
    "components.levelTestChat.yourScore",
    "components.mcq.description",
    "components.mcq.descriptionFailure",
    "components.mcq.descriptionLoading",
    "components.mcq.descriptionSuccess",
    "components.mcq.descriptionSuccess2",
    "components.mcq.elapsedTime",
    "components.mcq.nextQuestionButton",
    "components.mcq.questionHeading",
    "components.mcq.retakeButton",
    "components.mcq.startButton",
    "components.mcq.submitButton",
    "components.mcq.title",
    "components.menu",
    "components.myClasses.actions",
    "components.myClasses.archieve.archive",
    "components.myClasses.archieve.cancel",
    "components.myClasses.archieve.descriptionAfter",
    "components.myClasses.archieve.descriptionBefore",
    "components.myClasses.archieve.title",
    "components.myClasses.archieve.toast.errorArchive",
    "components.myClasses.archieve.toast.errorArchiveDescription",
    "components.myClasses.archieve.toast.successArchive",
    "components.myClasses.archieve.toast.successArchiveDescription",
    "components.myClasses.classCode",
    "components.myClasses.className",
    "components.myClasses.createNewClass.button",
    "components.myClasses.createNewClass.cancel",
    "components.myClasses.createNewClass.classCode",
    "components.myClasses.createNewClass.className",
    "components.myClasses.createNewClass.create",
    "components.myClasses.createNewClass.description",
    "components.myClasses.createNewClass.grade",
    "components.myClasses.createNewClass.selectGrade",
    "components.myClasses.createNewClass.title",
    "components.myClasses.createNewClass.toast.attention",
    "components.myClasses.createNewClass.toast.attentionDescription",
    "components.myClasses.createNewClass.toast.successCreate",
    "components.myClasses.createNewClass.toast.successDescription",
    "components.myClasses.delete.cancel",
    "components.myClasses.delete.delete",
    "components.myClasses.delete.descriptionAfter",
    "components.myClasses.delete.descriptionBefore",
    "components.myClasses.delete.title",
    "components.myClasses.delete.toast.errorDelete",
    "components.myClasses.delete.toast.errorDeleteDescription",
    "components.myClasses.delete.toast.successDelete",
    "components.myClasses.delete.toast.successDeleteDescription",
    "components.myClasses.detail",
    "components.myClasses.edit.className",
    "components.myClasses.edit.description",
    "components.myClasses.edit.grade",
    "components.myClasses.edit.selectGrade",
    "components.myClasses.edit.title",
    "components.myClasses.edit.toast.attention",
    "components.myClasses.edit.toast.attentionDescription",
    "components.myClasses.edit.toast.successUpdate",
    "components.myClasses.edit.toast.successUpdateDescription",
    "components.myClasses.edit.update",
    "components.myClasses.reports",
    "components.myClasses.roster",
    "components.myClasses.search",
    "components.myClasses.studentCount",
    "components.myClasses.title",
    "components.myStudent.actions",
    "components.myStudent.cancelReset",
    "components.myStudent.email",
    "components.myStudent.enroll",
    "components.myStudent.name",
    "components.myStudent.progress",
    "components.myStudent.reset",
    "components.myStudent.resetDescription",
    "components.myStudent.resetProgress",
    "components.myStudent.resetTitle",
    "components.myStudent.searchName",
    "components.myStudent.title",
    "components.myStudent.unEnroll",
    "components.passages.date",
    "components.passages.fiction",
    "components.passages.level",
    "components.passages.nonfiction",
    "components.passages.rating",
    "components.passages.resetGenre",
    "components.passages.resetSubGenre",
    "components.passages.selectGenre",
    "components.passages.selectSubGenre",
    "components.passages.sortBy",
    "components.passages.topic",
    "components.passages.type",
    "components.progressBarXp.congratulations",
    "components.progressBarXp.level",
    "components.progressBarXp.upLevel",
    "components.progressBarXp.xp",
    "components.questions.noQuestionBody",
    "components.rate.toast.success",
    "components.reports.actions",
    "components.reports.average",
    "components.reports.footer",
    "components.reports.lastActivity",
    "components.reports.level",
    "components.reports.name",
    "components.reports.search",
    "components.reports.selectTimeRange",
    "components.reports.studentXpDashboard",
    "components.reports.studentXpDashboardDescription",
    "components.reports.target",
    "components.reports.timeRange",
    "components.reports.timeRangeDropdown.Monthly",
    "components.reports.timeRangeDropdown.allTime",
    "components.reports.timeRangeDropdown.today",
    "components.reports.timeRangeDropdown.weekly",
    "components.reports.viewDetails",
    "components.reports.xp",
    "components.saq.description",
    "components.saq.descriptionFailure",
    "components.saq.descriptionLoading",
    "components.saq.descriptionSuccess",
    "components.saq.elapsedTime",
    "components.saq.practiceButton",
    "components.saq.question",
    "components.saq.rateButton",
    "components.saq.scorerate",
    "components.saq.submitButton",
    "components.saq.suggestedAnswer",
    "components.saq.title",
    "components.saq.wordCount",
    "components.saq.yourAnswer",
    "components.select.articleChoose",
    "components.select.articleChooseDescription",
    "components.select.back",
    "components.sidebarNav",
    "components.storyChapterContent.nextChapter",
    "components.storyChapterContent.openvoicebutton",
    "components.storyChapterContent.previousChapter",
    "components.storyChapterContent.saveToFlashcard",
    "components.storyChapterContent.translateButton.close",
    "components.storyChapterContent.translateButton.open",
    "components.wordList.closeButton",
    "components.wordList.detail",
    "components.wordList.matching.description",
    "components.wordList.saveButton",
    "components.wordList.tab.flashcard",
    "components.wordList.tab.manage",
    "components.wordList.tab.matching",
    "components.wordList.title",
    "pages.admin.dashboard.widgets.teacherEffectiveness.noData",
    "pages.student.lessonPage.audio unavailable",
    "pages.teacher.dashboardPage.classOverview.atRiskIndicator",
    "pages.teacher.dashboardPage.classOverview.class",
    "pages.teacher.dashboardPage.classOverview.classes",
    "pages.teacher.dashboardPage.classOverview.of",
    "pages.teacher.dashboardPage.classOverview.searchClasses",
    "pages.teacher.dashboardPage.classOverview.sortByClassName",
    "pages.teacher.dashboardPage.classOverview.tableName",
    "pages.teacher.dashboardPage.kpis.active30d",
    "pages.teacher.dashboardPage.kpis.assignmentsWithIncompleteWork",
    "pages.teacher.dashboardPage.kpis.averageLevelTooltip",
    "pages.teacher.dashboardPage.kpis.class",
    "pages.teacher.dashboardPage.kpis.classes",
    "pages.teacher.dashboardPage.kpis.managing",
    "pages.teacher.dashboardPage.kpis.of",
    "pages.teacher.dashboardPage.kpis.pendingAssignments",
    "pages.teacher.dashboardPage.kpis.pendingAssignmentsTooltip"
  ],
  "tw": [
    "components.activityCharts.daily.activity",
    "components.activityCharts.daily.empty",
    "components.activityCharts.engagement.empty",
    "components.activityCharts.engagement.sessions",
    "components.activityCharts.engagement.users",
    "components.activityCharts.errors.unableToLoad",
    "components.alertCenter.critical",
    "components.assignmentNotificationDialog.days",
    "components.questions.noQuestionBody",
    "pages.admin.dashboard.widgets.teacherEffectiveness.noData",
    "pages.student.lessonPage.audio unavailable",
    "pages.teacher.dashboardPage.aiBrief.refreshInsights",
    "pages.teacher.dashboardPage.classOverview.atRiskIndicator",
    "pages.teacher.dashboardPage.classOverview.class",
    "pages.teacher.dashboardPage.classOverview.classes",
    "pages.teacher.dashboardPage.classOverview.of",
    "pages.teacher.dashboardPage.classOverview.searchClasses",
    "pages.teacher.dashboardPage.classOverview.sortByClassName",
    "pages.teacher.dashboardPage.classOverview.tableName",
    "pages.teacher.dashboardPage.kpis.active30d",
    "pages.teacher.dashboardPage.kpis.assignmentsWithIncompleteWork",
    "pages.teacher.dashboardPage.kpis.averageLevelTooltip",
    "pages.teacher.dashboardPage.kpis.class",
    "pages.teacher.dashboardPage.kpis.classes",
    "pages.teacher.dashboardPage.kpis.managing",
    "pages.teacher.dashboardPage.kpis.of",
    "pages.teacher.dashboardPage.kpis.pendingAssignments",
    "pages.teacher.dashboardPage.kpis.pendingAssignmentsTooltip"
  ],
  "vi": [
    "components.activityCharts.daily.activity",
    "components.activityCharts.daily.empty",
    "components.activityCharts.engagement.empty",
    "components.activityCharts.engagement.sessions",
    "components.activityCharts.engagement.users",
    "components.activityCharts.errors.unableToLoad",
    "components.alertCenter.critical",
    "components.assignmentNotificationDialog.days",
    "components.questions.noQuestionBody",
    "pages.admin.dashboard.widgets.teacherEffectiveness.noData",
    "pages.student.lessonPage.audio unavailable",
    "pages.teacher.dashboardPage.aiBrief.refreshInsights",
    "pages.teacher.dashboardPage.classOverview.atRiskIndicator",
    "pages.teacher.dashboardPage.classOverview.class",
    "pages.teacher.dashboardPage.classOverview.classes",
    "pages.teacher.dashboardPage.classOverview.of",
    "pages.teacher.dashboardPage.classOverview.searchClasses",
    "pages.teacher.dashboardPage.classOverview.sortByClassName",
    "pages.teacher.dashboardPage.classOverview.tableName",
    "pages.teacher.dashboardPage.kpis.active30d",
    "pages.teacher.dashboardPage.kpis.assignmentsWithIncompleteWork",
    "pages.teacher.dashboardPage.kpis.averageLevelTooltip",
    "pages.teacher.dashboardPage.kpis.class",
    "pages.teacher.dashboardPage.kpis.classes",
    "pages.teacher.dashboardPage.kpis.managing",
    "pages.teacher.dashboardPage.kpis.of",
    "pages.teacher.dashboardPage.kpis.pendingAssignments",
    "pages.teacher.dashboardPage.kpis.pendingAssignmentsTooltip"
  ]
} as const;

type Messages = Record<string, unknown>;
type RequestConfigFn = (params: { requestLocale: Promise<string | undefined> }) => Promise<{ locale: string; timeZone?: string; messages: Messages }>;

/** The layout ids of FR-1 for Primary. The harness rejects a layout that this list lacks. */
const LAYOUT_IDS = ["root", "(index)", "(student)/settings", "(student)/student", "[...not-found]", "admin", "auth", "system", "teacher"] as const;

const ENTRY_NAMES = new Set(["page", "layout", "template", "default", "loading", "error", "not-found", "global-error"]);
const SKIP_DIRS = new Set(["node_modules", "__tests__", "__test__", "__mocks__"]);

interface RouteCase {
  file: string;
  route: string;
  kind: string;
  /** The layouts from the root down to the owning layout. */
  chain: string[];
}

const toPosix = (p: string): string => p.split(sep).join("/");

/**
 * Lists the localized route entry files and the layout chain of each.
 * @returns One case for each entry file under `app/[locale]`, sorted by file.
 */
function discoverRoutes(): RouteCase[] {
  const files: string[] = [];
  const visit = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) visit(full);
      } else if (/\.[jt]sx?$/.test(e.name) && ENTRY_NAMES.has(e.name.replace(/\.[jt]sx?$/, ""))) files.push(full);
    }
  };
  visit(LOCALE_DIR);
  return files.sort().map((full) => {
    const rel = toPosix(relative(LOCALE_DIR, full));
    const segments = rel.split("/");
    const base = segments.pop() as string;
    const chain = ["root"];
    for (let i = 1; i <= segments.length; i++) {
      const dir = segments.slice(0, i).join("/");
      if (["tsx", "jsx", "ts", "js"].some((ext) => existsSync(join(LOCALE_DIR, dir, `layout.${ext}`)))) chain.push(dir);
    }
    return {
      file: `app/[locale]/${rel}`,
      route: segments.filter((s) => !/^\(.*\)$/.test(s)).join("/") || "/",
      kind: base.replace(/\.[jt]sx?$/, ""),
      chain,
    };
  });
}

/** Finds the first element of a component type in an element tree that is not rendered. */
function findElement(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, type);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  if (node.type === type) return node as ReactElement<Record<string, unknown>>;
  return findElement(node.props.children, type);
}

/** The effective catalogue of a locale: the real request config result, with the `vi` overlay. */
async function effectiveMessages(locale: Locale): Promise<Messages> {
  return (await (requestConfig as unknown as RequestConfigFn)({ requestLocale: Promise.resolve(locale) })).messages;
}

/** The source catalogue of a locale before the overlay. */
async function sourceMessages(locale: Locale): Promise<Messages> {
  return (await import(`../../messages/${locale}.json`)).default as Messages;
}

interface Boundary {
  layout: string;
  messages: Messages;
  locale: string;
  timeZone: string | undefined;
}

/**
 * Resolves the provider boundary of the original chain for one locale: the real root layout and its root
 * provider. The provider has no `messages` prop, so the implicit prop comes from the real request result.
 * @param locale The route locale.
 * @returns The boundary list, the root provider element and whether its `messages` prop was implicit.
 */
async function originalChain(locale: Locale): Promise<{ boundaries: Boundary[]; provider: ReactElement<Record<string, unknown>>; implicit: boolean }> {
  REQUEST_STATE.locale = locale;
  const tree = await RootLayout({ children: null, params: Promise.resolve({ locale }) });
  const provider = findElement(tree, NextIntlClientProvider);
  if (!provider) throw new Error(`root layout renders no NextIntlClientProvider for ${locale}`);
  const implicit = provider.props.messages === undefined;
  const messages = implicit ? await effectiveMessages(locale) : (provider.props.messages as Messages);
  return { boundaries: [{ layout: "root", messages, locale, timeZone: provider.props.timeZone as string | undefined }], provider, implicit };
}

/** Layout files below the root that name a provider. */
function nestedProviderLayouts(routes: RouteCase[]): string[] {
  const layouts = [...new Set(routes.flatMap((r) => r.chain))].filter((id) => id !== "root");
  return layouts.filter((id) => {
    const file = ["tsx", "jsx", "ts", "js"].map((ext) => join(LOCALE_DIR, id, `layout.${ext}`)).find((f) => existsSync(f));
    return file !== undefined && /NextIntlClientProvider|LocaleProvider/.test(readFileSync(file, "utf8"));
  });
}

interface ContextRead {
  messages: Messages;
  locale: string;
  timeZone: string | undefined;
}

/** Captures one real messages boundary and its rendered provider context per route layout. */
async function splitRouteBoundaries(locale: Locale, chain: string[]): Promise<Boundary[]> {
  const contexts = new Map<string, ContextRead>();
  const additions = new Map<string, Messages>();
  const ContextProbe = ({ layout }: { layout: string }) => {
    contexts.set(layout, { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() });
    return null;
  };
  let children: ReactNode = <ContextProbe layout={chain[chain.length - 1]!} />;
  for (const layout of chain.slice(1).reverse()) {
    const element = await LocaleProvider({
      layout: layout as Exclude<(typeof LAYOUT_IDS)[number], "root">,
      children: <><ContextProbe layout={layout} />{children}</>,
    }) as ReactElement<Record<string, unknown>>;
    additions.set(layout, element.props.messages as Messages);
    children = element;
  }
  REQUEST_STATE.locale = locale;
  const rootTree = await RootLayout({
    children: <><ContextProbe layout="root" />{children}</>,
    params: Promise.resolve({ locale }),
  });
  const rootProvider = findElement(rootTree, NextIntlClientProvider);
  if (!rootProvider) throw new Error(`root layout renders no provider for ${locale}`);
  additions.set("root", rootProvider.props.messages as Messages);
  const { unmount } = render(cloneElement(rootProvider, { locale }, <><ContextProbe layout="root" />{children}</>));
  unmount();
  return chain.map((layout) => {
    const context = contexts.get(layout);
    const messages = additions.get(layout);
    if (!context || !messages) throw new Error(`missing captured provider boundary for ${locale} ${layout}`);
    return { layout, messages, locale: context.locale, timeZone: context.timeZone };
  });
}

/** Reads the contexts exposed by the deepest provider in a real layout chain. */
async function renderSplitRoute(locale: Locale, chain: string[], Consumer?: () => ReactNode): Promise<ContextRead> {
  let read: ContextRead | undefined;
  const Probe = () => {
    read = { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() };
    return Consumer ? <Consumer /> : null;
  };
  let children: ReactNode = <Probe />;
  for (const layout of chain.slice(1).reverse()) {
    children = await LocaleProvider({ layout: layout as Exclude<(typeof LAYOUT_IDS)[number], "root">, children });
  }
  REQUEST_STATE.locale = locale;
  const rootTree = await RootLayout({ children: null, params: Promise.resolve({ locale }) });
  const rootProvider = findElement(rootTree, NextIntlClientProvider);
  if (!rootProvider) throw new Error(`root layout renders no provider for ${locale}`);
  const { unmount } = render(cloneElement(rootProvider, { locale }, children));
  unmount();
  if (!read) throw new Error(`deepest provider did not render for ${locale}`);
  return read;
}

/** Renders the root provider with its resolved messages and a probe child, and reads the client context. */
function renderContext(provider: ReactElement<Record<string, unknown>>, locale: Locale, messages: Messages): ContextRead {
  let read: ContextRead | undefined;
  const Probe = () => {
    read = { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() };
    return null;
  };
  const { unmount } = render(cloneElement(provider, { locale, messages }, <Probe />));
  unmount();
  if (!read) throw new Error("the probe did not render");
  return read;
}

/** Reassembles two selections in the key order of their original catalogue. */
function mergeMessages(first: Messages, second: Messages, source: Messages): Messages {
  const out: Messages = {};
  for (const key of Object.keys(source)) {
    const left = first[key];
    const right = second[key];
    if (left !== undefined && right !== undefined && typeof left === "object" && left !== null && typeof right === "object" && right !== null) {
      out[key] = mergeMessages(left as Messages, right as Messages, source[key] as Messages);
    } else out[key] = left === undefined ? right : left;
  }
  return out;
}

/** Loads a production module without making its absence a Vitest collection error. */
function loadOptional(path: string): Record<string, unknown> | undefined {
  const base = join(APP_ROOT, path.replace(/^@\//, ""));
  const file = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
  if (!file) return undefined;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(file) as Record<string, unknown>;
}

/** Selects the root messages from the production contract when Green provides it. */
function selectRoot(messages: Messages): Messages {
  const module = loadOptional("@/i18n/namespaces");
  const map = module?.layoutNamespaces as Record<string, readonly string[]> | undefined;
  const select = module?.selectMessages as ((source: Messages, paths: readonly string[]) => Messages) | undefined;
  return select && map?.root ? select(messages, map.root) : messages;
}

const routes = discoverRoutes();

describe("Primary original providers", () => {
  it("lists every localized route entry with a layout chain of known layout ids", () => {
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.some((r) => r.kind === "page")).toBe(true);
    const used = new Set(routes.flatMap((r) => r.chain));
    for (const id of used) expect(LAYOUT_IDS as readonly string[]).toContain(id);
    expect([...used].sort()).toEqual([...LAYOUT_IDS].sort());
    expect(new Set(routes.map((r) => r.file)).size).toBe(routes.length);
  });

  it("puts a provider in each nested layout of the plan table", () => {
    expect(nestedProviderLayouts(routes).sort()).toEqual([
      "(index)", "(student)/settings", "(student)/student", "[...not-found]", "admin", "auth", "system", "teacher",
    ].sort());
  });

  it("applies the public overlay to vi only", async () => {
    const [en, vi_] = [await sourceMessages("en"), await sourceMessages("vi")];
    for (const ns of PUBLIC_NAMESPACES) {
      expect(en[ns]).toBeDefined();
      expect(vi_[ns]).toBeUndefined();
    }
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const source = await sourceMessages(locale);
      expect(Object.keys(effective).length).toBeGreaterThan(0);
      if (locale === "vi") for (const ns of PUBLIC_NAMESPACES) expect(effective[ns]).toEqual(en[ns]);
      else expect(JSON.stringify(effective)).toBe(JSON.stringify(source));
    }
  });

  it.each(LOCALES)("resolves explicit root messages from the real request result in %s", async (locale) => {
    const effective = await effectiveMessages(locale);
    const { boundaries, provider, implicit } = await originalChain(locale);
    expect(implicit).toBe(false);
    expect(boundaries).toHaveLength(1);
    expect(JSON.stringify(boundaries[0].messages)).toBe(JSON.stringify(selectRoot(effective)));
    expect(provider.props.timeZone).toBe("Asia/Bangkok");
  });

  it("requires explicit root messages", async () => {
    const { boundaries, provider } = await originalChain("en");
    const effective = await effectiveMessages("en");
    const namespaceMap = loadOptional("@/i18n/namespaces")?.layoutNamespaces as Record<string, readonly string[]> | undefined;
    const rootGroups = namespaceMap?.root ?? scanPrimaryApp().inventory().layouts.root.entry;
    const extraGroups = groupPaths(boundaries[0].messages, PRIMARY_SCAN_CONFIG.twoSegment).filter((group) => !rootGroups.includes(group));
    expect(extraGroups, `implicit full inheritance sends extra groups: ${extraGroups.join(", ")}`).toEqual([]);
    const props = mutateProps(provider.props);
    expect(props.messages).toBeDefined();
    expect(props.messages).toEqual(selectRoot(effective));
    const changed = mutateProps(provider.props);
    expect(changed).toEqual(provider.props);
  });

  it("reconstructs the locale", async () => {
    const namespaceModule = loadOptional("@/i18n/namespaces");
    const map = namespaceModule?.layoutNamespaces as Record<string, readonly string[]> | undefined;
    const select = namespaceModule?.selectMessages as ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
    expect(typeof select).toBe("function");
    for (const locale of LOCALES) {
      const source = await sourceMessages(locale);
      const effective = await effectiveMessages(locale);
      for (const id of LAYOUT_IDS) {
        const paths = map?.[id];
        expect(paths).toBeDefined();
        const sourcePart = select ? select(source, paths ?? []) : undefined;
        const sourceRest = select ? select(source, groupPaths(source, PRIMARY_SCAN_CONFIG.twoSegment).filter((path) => !paths?.includes(path))) : undefined;
        const selectedPart = select ? mutateTree("partition", select(effective, paths ?? [])) : undefined;
        const effectiveRest = select ? select(effective, groupPaths(effective, PRIMARY_SCAN_CONFIG.twoSegment).filter((path) => !paths?.includes(path))) : undefined;
        expect(JSON.stringify(sourcePart && sourceRest ? mergeMessages(sourcePart, sourceRest, source) : undefined)).toBe(JSON.stringify(source));
        expect(JSON.stringify(selectedPart && effectiveRest ? mergeMessages(selectedPart, effectiveRest, effective) : undefined)).toBe(JSON.stringify(effective));
      }
      if (locale === "vi") expect(Object.keys(effective)).toEqual(expect.arrayContaining([...PUBLIC_NAMESPACES]));
      expect(Object.keys(source).length).toBeGreaterThan(0);
    }
  });

  it.each(LOCALES)("renders the root selection with a full-catalogue control in %s", async (locale) => {
    const effective = await effectiveMessages(locale);
    const { boundaries, provider } = await originalChain(locale);
    const context = renderContext(provider, locale, boundaries[0].messages);
    const fullControl = renderContext(provider, locale, effective);
    expect(Object.keys(context.messages).length).toBeGreaterThan(0);
    expect(JSON.stringify(context.messages)).toBe(JSON.stringify(selectRoot(effective)));
    expect(JSON.stringify(fullControl.messages)).toBe(JSON.stringify(effective));
    expect(context.locale).toBe(locale);
    expect(context.timeZone).toBe("Asia/Bangkok");
  });

  it("rejects conflicting leaves", () => {
    const parent = { PublicSite: { title: "parent" } };
    const addition = { PublicSite: { title: "child" } };
    expect(() => mergeAdapter()(parent, addition)).toThrow("PublicSite.title");
  });

  it("matches the exact route subset", async () => {
    const inventory = scanPrimaryApp().inventory();
    expect(routes.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const full = renderContext((await originalChain(locale)).provider, locale, effective);
      for (const route of routes) {
        const required = [...new Set(route.chain.flatMap((id) => inventory.layouts[id]?.entry ?? []))];
        const selector = loadOptional("@/i18n/namespaces")?.selectMessages as
          ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
        if (!selector) throw new Error(`locale ${locale}, route ${route.route}: selector is unavailable`);
        const routeExpected = selector(effective, required);
        const actual = await renderSplitRoute(locale, route.chain);
        const [extraPath, changedZone] = chainFaults({ ...actual, timeZone: actual.timeZone ?? "" });
        expect(Object.keys(routeExpected).length, `locale ${locale}, route ${route.route} has an empty expected selection`).toBeGreaterThan(0);
        expect(sameTreeKeys(extraPath.messages, routeExpected), `locale ${locale}, route ${route.route} has an unexpected path`).toBe(true);
        expect(JSON.stringify(orderLikeCatalogue(effective, extraPath.messages)), `locale ${locale}, route ${route.route} differs in values`).toBe(JSON.stringify(orderLikeCatalogue(effective, routeExpected)));
        expect(actual.locale, `locale ${locale}, route ${route.route} differs from control`).toBe(full.locale);
        expect(actual.timeZone, `locale ${locale}, route ${route.route} differs from control`).toBe(full.timeZone);
        expect(changedZone.timeZone, `locale ${locale}, route ${route.route} time-zone mutation was not detected`).toBe(full.timeZone);
      }
    }
  }, 300_000);

  it("matches the full catalogue", async () => {
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      const control = renderContext(provider, locale, effective);
      expect(Object.keys(control.messages).length, `locale ${locale} full control is empty`).toBeGreaterThan(0);
      expect(JSON.stringify(mutateTree("control", control.messages))).toBe(JSON.stringify(effective));
      expect(control.locale).toBe(locale);
      expect(control.timeZone).toBe("Asia/Bangkok");
    }
  });

  it("keeps English public labels", async () => {
    const sourceVi = await sourceMessages("vi");
    const effectiveVi = await effectiveMessages("vi");
    expect(PUBLIC_NAMESPACES.length).toBeGreaterThan(0);
    for (const namespace of PUBLIC_NAMESPACES) {
      expect(sourceVi[namespace]).toBeUndefined();
      expect(effectiveVi[namespace]).toEqual((await sourceMessages("en"))[namespace]);
    }
    const changed = mutateTree("fallback", effectiveVi, Object.fromEntries(PUBLIC_NAMESPACES.map((name) => [name, effectiveVi[name]])));
    for (const namespace of PUBLIC_NAMESPACES) expect(changed[namespace]).toEqual(effectiveVi[namespace]);
  });

  it("renders inherited errors", async () => {
    const route = routes.find((candidate) => candidate.route === "student/home" && candidate.kind === "page");
    expect(route).toBeDefined();
    const actual = await renderSplitRoute("en", route!.chain);
    expect(actual.messages.Error).toBeDefined();
    const merged = mergeAdapter()(actual.messages, {});
    expect(merged.Error).toEqual(actual.messages.Error);
  });

  it("resolves raw rewards", async () => {
    const route = routes.find((candidate) => candidate.route === "student/games/story" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const split = await renderSplitRoute(locale, route!.chain);
      const splitMessages = mutateTree("raw", split.messages);
      let splitRaw: unknown;
      let controlRaw: unknown;
      const SplitRawConsumer = () => {
        const tRoot = useTranslations();
        splitRaw = tRoot.raw("RpgRewards");
        return null;
      };
      const ControlRawConsumer = () => {
        const tRoot = useTranslations();
        controlRaw = tRoot.raw("RpgRewards");
        return null;
      };
      await renderSplitRoute(locale, route!.chain, SplitRawConsumer);
      const { unmount } = render(
        <NextIntlClientProvider locale={locale} messages={effective} timeZone="Asia/Bangkok">
          <ControlRawConsumer />
        </NextIntlClientProvider>,
      );
      unmount();
      expect(splitRaw, `locale ${locale}: raw consumer differs from full control`).toEqual(controlRaw);
      expect(splitMessages.RpgRewards, `locale ${locale}: mutation removed raw game rewards`).toBeDefined();
    }
  });

  it("renders scoped and dynamic consumers in the route chain", async () => {
    const route = routes.find((candidate) => candidate.route === "student/lesson/[id]" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const control = renderContext((await originalChain(locale)).provider, locale, effective);
      const split = await renderSplitRoute(locale, route!.chain);
      const splitReads: unknown[] = [];
      const controlReads: unknown[] = [];
      const Consumer = () => {
        const scoped = useTranslations("StudentGames");
        const dynamicScope = "LessonCloze";
        const dynamic = useTranslations(dynamicScope);
        splitReads.push(scoped.raw("challengePanel"), dynamic.raw("title"));
        return null;
      };
      await renderSplitRoute(locale, route!.chain, Consumer);
      const ControlConsumer = () => {
        const scoped = useTranslations("StudentGames");
        const dynamicScope = "LessonCloze";
        const dynamic = useTranslations(dynamicScope);
        controlReads.push(scoped.raw("challengePanel"), dynamic.raw("title"));
        return null;
      };
      const { unmount } = render(
        <NextIntlClientProvider locale={locale} messages={control.messages} timeZone={control.timeZone}>
          <ControlConsumer />
        </NextIntlClientProvider>,
      );
      unmount();
      expect(split.messages.StudentGames).toEqual(control.messages.StudentGames);
      expect(splitReads).toEqual(controlReads);
    }
  });

  it("wires every layout id from the plan table", () => {
    for (const id of LAYOUT_IDS.slice(1)) {
      const layoutPath = join(LOCALE_DIR, id, "layout.tsx");
      expect(existsSync(layoutPath), `layout file missing for ${id}`).toBe(true);
      const source = readFileSync(layoutPath, "utf8");
      expect(source, `layout does not pass expected id ${id}`).toContain(`layout="${id}"`);
    }
  });

  it("identifies the route and game branch", () => {
    const route = "student/lesson/[id]";
    const branch = "SentenceFlashcards";
    const missingMessages = { Lesson: { lesson: "Lesson" } };
    let diagnostic = "";
    try {
      const MissingBranchProbe = () => {
        const translate = useTranslations("SentenceFlashcards");
        return <span>{translate("title")}</span>;
      };
      render(<NextIntlClientProvider locale="en" messages={missingMessages} onError={(error) => { diagnostic = `${error.code}: ${error.message}`; }}><MissingBranchProbe /></NextIntlClientProvider>);
    } catch (error) {
      diagnostic = error instanceof Error ? error.message : String(error);
    }
    const changed = mutateDiagnostic(diagnostic, branch);
    expect(missingMessages).not.toHaveProperty(branch);
    expect(changed).toContain(route);
    expect(changed).toContain(branch);
  });

  it("matches the control on recorded locale gaps", async () => {
    const recorded = PRIMARY_RECORDED_GAPS;
    const effectiveGaps = mutateGaps(recorded);
    expect(Object.keys(recorded)).toEqual([...LOCALES]);
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      expect(recorded[locale].length, `locale ${locale} has no recorded gaps`).toBeGreaterThan(0);
      for (const path of recorded[locale]) expect(hasMessagePath(effective, path), `${locale}: recorded gap ${path} is present`).toBe(false);
      const falseGaps = effectiveGaps[locale].filter((path) => hasMessagePath(effective, path));
      expect(falseGaps, `locale ${locale} contains a false recorded gap`).toEqual([]);
      const route = routes.find((candidate) => candidate.route === "student/lesson/[id]" && candidate.kind === "page");
      expect(route).toBeDefined();
      const control = renderContext((await originalChain(locale)).provider, locale, effective);
      const split = await renderSplitRoute(locale, route!.chain);
      for (const path of recorded[locale]) {
        const controlProbe = renderGapProbe(locale, control.messages, path);
        const splitProbe = renderGapProbe(locale, split.messages, path);
        expect(splitProbe, `${locale}: gap probe ${path} differs from full control`).toEqual(controlProbe);
      }
    }
  });
});

/** Checks whether a dotted path exists in a message tree. */
function hasMessagePath(messages: Messages, path: string): boolean {
  let value: unknown = messages;
  for (const key of path.split(".")) {
    if (!value || typeof value !== "object" || !Object.prototype.hasOwnProperty.call(value, key)) return false;
    value = (value as Messages)[key];
  }
  return true;
}

/** Orders a selected tree by its source catalogue without changing values. */
function orderLikeCatalogue(catalogue: Messages, selected: Messages): Messages {
  const ordered: Messages = {};
  for (const [key, sourceValue] of Object.entries(catalogue)) {
    if (!Object.prototype.hasOwnProperty.call(selected, key)) continue;
    const value = selected[key];
    if (sourceValue && value && typeof sourceValue === "object" && typeof value === "object" && !Array.isArray(sourceValue) && !Array.isArray(value)) {
      ordered[key] = orderLikeCatalogue(sourceValue as Messages, value as Messages);
    } else ordered[key] = value;
  }
  return ordered;
}

/** Compares exact paths and values without depending on insertion order. */
function sameTreeKeys(actual: Messages, expected: Messages): boolean {
  if (Object.keys(actual).length !== Object.keys(expected).length) return false;
  for (const [key, value] of Object.entries(actual)) {
    if (!Object.prototype.hasOwnProperty.call(expected, key)) return false;
    const other = expected[key];
    if (value && other && typeof value === "object" && typeof other === "object" && !Array.isArray(value) && !Array.isArray(other)) {
      if (!sameTreeKeys(value as Messages, other as Messages)) return false;
    } else if (JSON.stringify(value) !== JSON.stringify(other)) return false;
  }
  return true;
}

/** Exercises one recorded missing translation against a real next-intl provider. */
function renderGapProbe(locale: Locale, messages: Messages, path: string): { errors: string[]; text: string } {
  const segments = path.split(".");
  const namespace = segments.slice(0, -1).join(".");
  const key = segments[segments.length - 1]!;
  const errors: string[] = [];
  const Probe = () => {
    const translate = useTranslations(namespace);
    return <span>{translate(key)}</span>;
  };
  const { container, unmount } = render(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Bangkok" onError={(error) => errors.push(`${error.code}: ${error.message}`)}>
      <Probe />
    </NextIntlClientProvider>,
  );
  const text = container.textContent ?? "";
  unmount();
  return { errors, text };
}

const CAPTURE_DIR = process.env.I18N_CAPTURE_DIR;

if (CAPTURE_DIR) {
  it("writes the Primary provider capture", async () => {
    const objects: Messages[] = [];
    const byJson = new Map<string, number>();
    const intern = (value: Messages): number => {
      const json = JSON.stringify(value);
      let id = byJson.get(json);
      if (id === undefined) {
        id = objects.length;
        objects.push(value);
        byJson.set(json, id);
      }
      return id;
    };
    const effective: Record<string, number> = {};
    const source: Record<string, number> = {};
    const rows: { locale: string; file: string; route: string; kind: string; layout: string; chain: string[]; implicit: boolean; boundaries: { layout: string; messages: number }[] }[] = [];
    for (const locale of LOCALES) {
      effective[locale] = intern(await effectiveMessages(locale));
      source[locale] = intern(await sourceMessages(locale));
      const { implicit } = await originalChain(locale);
      for (const r of routes) {
        const boundaries = await splitRouteBoundaries(locale, r.chain);
        rows.push({ locale, file: r.file, route: r.route, kind: r.kind, layout: r.chain[r.chain.length - 1], chain: r.chain, implicit, boundaries: boundaries.map((b) => ({ layout: b.layout, messages: intern(b.messages) })) });
      }
    }
    mkdirSync(CAPTURE_DIR, { recursive: true });
    const revision = execSync("git rev-parse HEAD", { cwd: APP_ROOT }).toString().trim();
    writeFileSync(join(CAPTURE_DIR, "captured-primary.json"), `${JSON.stringify({ app: "primary", revision, layouts: LAYOUT_IDS, locales: LOCALES, effective, source, objects, rows })}\n`);
    expect(rows.length).toBe(routes.length * LOCALES.length);
  }, 300_000);
}
