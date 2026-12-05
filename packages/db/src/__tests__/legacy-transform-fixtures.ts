/**
 * P5.2 Red fixtures: one full legacy row per mapped table, built from the
 * real legacy column lists in
 * /home/daniebo/review-p48/prodcheck/cols-reading_advantage.txt.
 *
 * Every row holds every legacy column so the coverage test can prove no
 * silent drop. Ids are shared across fixtures so FKs resolve: pre-map
 * each fixture id with ctx.mapId before calling mapRow.
 */
import type { LegacyRow } from "./legacy-transform-contract.js";
import {
  expectTable,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";

export const TS = "2026-01-15T10:00:00.000Z";

export const IDS = {
  school1: "school-1",
  schoolUuid: "123e4567-e89b-12d3-a456-426614174000",
  user1: "alpha-user-01",
  user2: "beta-user-02",
  user3: "gamma-user-03",
  license1: "license-1",
  classroom1: "class-1",
  article1: "article-1",
  story1: "story-1",
  chapter1: "chapter-1",
  mcq1: "mcq-1",
  saq1: "saq-1",
  laq1: "laq-1",
  assignment1: "assignment-1",
  activity1: "activity-1",
  xp1: "xp-1",
  xp2: "xp-2",
  ranking1: "ranking-1",
  goal1: "goal-1",
  milestone1: "milestone-1",
  progress1: "progress-1",
  insight1: "insight-1",
  cache1: "cache-1",
} as const;

export function userRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.user1,
    email: "p52t1@example.com",
    email_verified: TS,
    name: "P52 Teacher",
    image: null,
    role: "TEACHER",
    school_id: IDS.school1,
    license_id: null,
    expired_date: null,
    level: 3,
    cefr_level: "B1",
    xp: 120,
    password: "P52-Plain-One!",
    createdAt: TS,
    updatedAt: TS,
    onborda: false,
    ...overrides,
  };
}

export function googleAccountRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "acc-g1",
    user_id: IDS.user1,
    access_token: "access-token-1",
    refresh_token: "refresh-token-1",
    expires_at: 1800000000,
    provider: "google",
    provider_account_id: "goog-sub-123",
    type: "oauth",
    token_type: "Bearer",
    id_token: "id-token-1",
    scope: "openid email",
    session_state: "state-1",
    ...overrides,
  };
}

export function credentialAccountRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "acc-c1",
    user_id: IDS.user2,
    access_token: null,
    refresh_token: null,
    expires_at: null,
    provider: "credentials",
    provider_account_id: IDS.user2,
    type: "credentials",
    token_type: null,
    id_token: null,
    scope: null,
    session_state: null,
    ...overrides,
  };
}

export function schoolRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.school1,
    name: "P52 School",
    country: "Thailand",
    district: null,
    province: "Bangkok",
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function licenseRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.license1,
    key: "LIC-KEY-1",
    maxUsers: 30,
    used_licenses: 4,
    licenseType: "PREMIUM",
    owner_user_id: IDS.user1,
    schoolName: "P52 School",
    school_id: IDS.school1,
    feature_flags: { a: true },
    expiresAt: TS,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function licenseOnUsersRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    userId: IDS.user1,
    licenseId: IDS.license1,
    activateAt: TS,
    ...overrides,
  };
}

export function classroomRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.classroom1,
    classroom_name: "Math 1",
    school_id: IDS.school1,
    teacher_id: IDS.user1,
    created_by: IDS.user1,
    class_code: "CODE1",
    code_expires_at: null,
    grade: 4,
    archived: false,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function classroomStudentsRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "cs-1",
    classroom_id: IDS.classroom1,
    student_id: IDS.user1,
    createdAt: TS,
    ...overrides,
  };
}

export function classroomTeachersRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "ct-1",
    classroom_id: IDS.classroom1,
    teacher_id: IDS.user1,
    role: "OWNER",
    createdAt: TS,
    ...overrides,
  };
}

export function articleRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.article1,
    title: "P52 Article",
    passage: "Once upon a time in a classroom.",
    summary: "A story summary.",
    type: "Fiction",
    genre: "Adventure",
    sub_genre: null,
    translated_summary: { th: "สรุป" },
    translated_passage: { th: "กาลครั้งหนึ่ง" },
    image_description: "A classroom",
    sentences: [{ text: "Once upon a time." }],
    words: [{ vocabulary: "classroom", definition: "a room" }],
    audio_url: null,
    audio_word_url: null,
    author_id: IDS.user1,
    cefr_level: "A2",
    ra_level: 5,
    rating: 4.5,
    is_public: true,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function mcqRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.mcq1,
    article_id: IDS.article1,
    chapter_id: null,
    question: "What is this?",
    options: ["opt-a", "opt-b", "opt-c"],
    answer: "opt-b",
    textual_evidence: "evidence text",
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function saqRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.saq1,
    article_id: IDS.article1,
    chapter_id: null,
    question: "Explain.",
    answer: "Because.",
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function laqRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.laq1,
    article_id: IDS.article1,
    chapter_id: null,
    question: "Discuss.",
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function storyRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.story1,
    title: "P52 Story",
    summary: "Story summary.",
    type: "Adventure",
    genre: "Fantasy",
    subgenre: null,
    ra_level: 6,
    cefr_level: "B1",
    rating: 4.0,
    average_rating: 4.0,
    author_id: IDS.user1,
    image_description: "A dragon",
    story_bible: null,
    translated_summary: { th: "สรุปนิทาน" },
    is_public: true,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function chapterRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: IDS.chapter1,
    story_id: IDS.story1,
    chapter_number: 1,
    title: "Chapter One",
    summary: "It begins.",
    passage: "Chapter text.",
    type: "Story",
    genre: "Fantasy",
    sub_genre: null,
    cefr_level: "B1",
    ra_level: 6,
    rating: 4.0,
    user_rating_count: 2,
    word_count: 3,
    sentences: [],
    words: [],
    translated_summary: null,
    translated_passage: null,
    image_description: null,
    audio_url: null,
    audio_word_url: null,
    author_id: IDS.user1,
    is_public: true,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function storyTimepointsRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "stp-1",
    story_id: IDS.story1,
    chapter_number: 1,
    timepoints: [{ file: "a.mp3" }],
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function storyRecordRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "strec-1",
    user_id: IDS.user1,
    story_id: IDS.story1,
    title: "P52 Story",
    level: 2,
    rated: true,
    score: 80,
    status: "COMPLETED",
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function chapterTrackingRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "cht-1",
    user_id: IDS.user1,
    story_id: IDS.story1,
    chapter_number: 1,
    title: "Chapter One",
    level: 2,
    rated: false,
    scores: [80],
    status: "COMPLETED",
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function storyAssignmentRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "sta-1",
    classroom_id: IDS.classroom1,
    story_id: IDS.story1,
    article_id: IDS.article1,
    user_id: IDS.user1,
    title: "Read this",
    description: null,
    status: "NOT_STARTED",
    due_date: null,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function lessonRecordRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  const phases: LegacyRow = { article_id: IDS.article1, user_id: IDS.user1 };
  for (let n = 1; n <= 14; n += 1) phases[`phase${n}`] = { done: n === 1 };
  return {
    id: "lr-1",
    ...phases,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function assignmentRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.assignment1,
    article_id: IDS.article1,
    classroom_id: IDS.classroom1,
    title: "Homework",
    description: "Do it.",
    due_date: null,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function studentAssignmentRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "san-1",
    assignment_id: IDS.assignment1,
    student_id: IDS.user1,
    completed_at: TS,
    started_at: TS,
    score: 90,
    status: "COMPLETED",
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function assignmentNotificationRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "an-1",
    assignment_id: IDS.assignment1,
    student_id: IDS.user1,
    teacher_id: IDS.user1,
    is_noticed: false,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function userActivityRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.activity1,
    user_id: IDS.user1,
    activity_type: "ARTICLE_READ",
    completed: true,
    target_id: IDS.article1,
    timer: 120,
    details: { pages: 3 },
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function xpLogRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.xp1,
    user_id: IDS.user1,
    activity_id: IDS.activity1,
    activity_type: "ARTICLE_READ",
    xp_earned: 10,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

export function gameRankingRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.ranking1,
    user_id: IDS.user1,
    game_type: "DRAGON_FLIGHT",
    difficulty: "easy",
    total_xp: 40,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function wordRecordRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "wr-1",
    user_id: IDS.user1,
    article_id: IDS.article1,
    story_id: null,
    chapter_number: null,
    word: { vocabulary: "classroom", definition: "a room" },
    difficulty: 2.5,
    stability: 1.5,
    due: TS,
    elapsed_days: 1,
    lapses: 0,
    reps: 3,
    scheduled_days: 2,
    state: 1,
    save_to_flashcard: true,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function sentenceRecordRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "sr-1",
    user_id: IDS.user1,
    article_id: IDS.article1,
    story_id: null,
    chapter_number: null,
    sentence: "Once upon a time.",
    translation: "กาลครั้งหนึ่ง",
    sn: 1,
    timepoint: 1.5,
    end_timepoint: 3.0,
    audio_url: null,
    update_score: 5,
    difficulty: 1.0,
    stability: 2.0,
    due: TS,
    elapsed_days: 0,
    lapses: 0,
    reps: 1,
    scheduled_days: 1,
    state: 0,
    save_to_flashcard: false,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function learningGoalRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.goal1,
    user_id: IDS.user1,
    goal_type: "XP_TOTAL",
    title: "Read more",
    description: null,
    target_value: 100,
    current_value: 20,
    unit: "xp",
    status: "ACTIVE",
    priority: "MEDIUM",
    start_date: null,
    target_date: null,
    completed_at: null,
    is_recurring: false,
    recurring_period: null,
    metadata: null,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function goalMilestoneRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.milestone1,
    goal_id: IDS.goal1,
    title: "Quarter",
    description: null,
    target_value: 25,
    achieved_at: null,
    order: 1,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function goalProgressRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.progress1,
    goal_id: IDS.goal1,
    value: 5,
    previous_value: 0,
    new_value: 5,
    note: null,
    activity_id: IDS.activity1,
    activity_type: "ARTICLE_READ",
    created_at: TS,
    ...overrides,
  };
}

export function aiInsightRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.insight1,
    insight_type: "TREND",
    scope: "CLASSROOM",
    priority: "HIGH",
    title: "Trend",
    description: "A trend.",
    confidence: 0.8,
    classroom_id: IDS.classroom1,
    license_id: null,
    user_id: null,
    data: null,
    action_taken: false,
    dismissed: false,
    dismissed_at: null,
    generated_by: "system",
    model_version: "v1",
    valid_until: null,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function aiInsightCacheRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: IDS.cache1,
    cache_key: "key-1",
    scope: "STUDENT",
    insights: [{ t: 1 }],
    metrics: null,
    expires_at: TS,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function genreAdjacencyRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    id: "ga-1",
    primary_genre: "Fantasy",
    adjacent_genre: "Adventure",
    weight: 0.7,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function raCefrRow(overrides: Record<string, unknown> = {}): LegacyRow {
  return {
    id: "ra-1",
    ra_level: 5,
    cefr_level: "A2",
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

export function verificationTokenRow(
  overrides: Record<string, unknown> = {},
): LegacyRow {
  return {
    identifier: "p52t1@example.com",
    token: "token-1",
    expires: TS,
    ...overrides,
  };
}

/**
 * Maps the parent rows every other fixture needs, in dependency order, so
 * foreign keys resolve no matter how Green separates id derivation from
 * parent presence (F3). classrooms.mapRow links its teacher internally,
 * so assignments resolve after this pipeline runs.
 */
export async function mapStandardParents(
  api: TransformApi,
  ctx: TransformContext,
): Promise<void> {
  await expectTable(api, "schools").mapRow(schoolRow(), ctx);
  await expectTable(api, "schools").mapRow(
    schoolRow({ id: IDS.schoolUuid, name: "Uuid School" }),
    ctx,
  );
  await expectTable(api, "users").mapRow(userRow(), ctx);
  await expectTable(api, "users").mapRow(
    userRow({ id: IDS.user2, email: "p52t1@other.org", password: "x" }),
    ctx,
  );
  await expectTable(api, "users").mapRow(
    userRow({ id: IDS.user3, email: null, password: null }),
    ctx,
  );
  await expectTable(api, "licenses").mapRow(licenseRow(), ctx);
  await expectTable(api, "classrooms").mapRow(classroomRow(), ctx);
  await expectTable(api, "article").mapRow(articleRow(), ctx);
  await expectTable(api, "stories").mapRow(storyRow(), ctx);
  await expectTable(api, "chapters").mapRow(chapterRow(), ctx);
  await expectTable(api, "learning_goals").mapRow(learningGoalRow(), ctx);
  await expectTable(api, "assignments").mapRow(assignmentRow(), ctx);
}
