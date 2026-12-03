import type { LegacyRow, TransformContext } from "./context.js";
import { LegacyTransformError } from "./errors.js";
import { mapEnumLabel } from "./enums.js";
import { mapIdValue } from "./ids.js";
import { deriveUsername } from "./usernames.js";

/** Result of one row transform: one target row, several rows, or null to skip the row. */
export type MappedRows = LegacyRow | LegacyRow[] | null;

/** One legacy table and how its rows become target rows. */
export interface TableTransform {
  /** Legacy table name as stored in the dump. */
  legacyTable: string;
  /** Target table name. */
  targetTable: string;
  /** Legacy columns with no target. Must match the map exactly. */
  drops: string[];
  /** Every legacy column the transform handles (read or dropped). A source column outside this list fails the run. */
  columns: string[];
  /** Transforms one legacy row. Throws on an unmapped value. */
  mapRow: (row: LegacyRow, ctx: TransformContext) => Promise<MappedRows>;
  /** Legacy table the runner reads for this entry. Defaults to `legacyTable`. */
  sourceTable?: string;
  /** False for an alias that the runner skips. Defaults to true. */
  inRunner?: boolean;
  /** Target property names of the key. Defaults to `["id"]`. */
  keyProps?: string[];
  /** Id-map table name of this table's own primary key. The runner registers every source id before mapping, so parent checks do not depend on row order. */
  idTable?: string;
}

/** Reads a required, non-null text value. */
function required(table: string, row: LegacyRow, col: string): string {
  const value = row[col];
  if (value === null || value === undefined || value === "") {
    throw new LegacyTransformError(`${table}.${col} is null`);
  }
  return String(value);
}

/** Reads an optional text value as text or null. */
function optional(row: LegacyRow, col: string): string | null {
  const value = row[col];
  return value === null || value === undefined ? null : String(value);
}

/** Returns the value, or undefined for null so the target default applies. */
function orDefault(row: LegacyRow, col: string): unknown {
  const value = row[col];
  return value === null ? undefined : value;
}

/** Copies legacy columns to target keys (value unchanged). */
function copy(row: LegacyRow, spec: Record<string, string>): LegacyRow {
  const out: LegacyRow = {};
  for (const [legacy, target] of Object.entries(spec)) out[target] = row[legacy];
  return out;
}

/** Removes undefined values so the target default applies. */
function strip(row: LegacyRow): LegacyRow {
  for (const key of Object.keys(row)) if (row[key] === undefined) delete row[key];
  return row;
}

/** Looks up an optional parent id. */
function optionalParent(ctx: TransformContext, table: string, row: LegacyRow, col: string): string | null {
  const value = optional(row, col);
  return value === null ? null : ctx.requireMapped(table, value);
}

/** Derives the target id of a text reference to a remapped PK. A UUID stays as it is. Null stays null. */
function derivedReference(table: string, row: LegacyRow, col: string): string | null {
  const value = optional(row, col);
  return value === null ? null : mapIdValue(table, value);
}

const POLYMORPHIC_TARGETS = [
  "articles",
  "stories",
  "chapters",
  "multiple_choice_questions",
  "short_answer_questions",
  "long_answer_questions",
  "classrooms",
  "assignments",
] as const;
const LEDGER_TARGETS = ["user_activity", ...POLYMORPHIC_TARGETS] as const;
const QUESTION_TABLES = ["multiple_choice_questions", "short_answer_questions", "long_answer_questions"] as const;
const DETAIL_REFERENCE_TABLES: Record<string, readonly string[] | string> = {
  articleId: "articles",
  storyId: "stories",
  chapterId: "chapters",
  classroomId: "classrooms",
  assignmentId: "assignments",
  questionId: QUESTION_TABLES,
};

/** Direct target tables by activity type. An unlisted type may point at any of the polymorphic targets. */
const TARGETS_BY_ACTIVITY_TYPE: Readonly<Record<string, readonly string[]>> = {
  ARTICLE_READ: ["articles"],
  ARTICLE_RATING: ["articles"],
  STORIES_READ: ["stories"],
  STORIES_RATING: ["stories"],
  CHAPTER_READ: ["chapters", "stories"],
  CHAPTER_RATING: ["chapters", "stories"],
  // A story question writes the story id as its raw ledger target, so stories belong to the question types.
  MC_QUESTION: ["multiple_choice_questions", "articles", "chapters", "stories"],
  SA_QUESTION: ["short_answer_questions", "articles", "chapters", "stories"],
  LA_QUESTION: ["long_answer_questions", "articles", "chapters", "stories"],
};

const CHAPTER_KEY = /^(.+)_(\d+)$/;
const MCQ_KEY = /^(.+)_(\d+)_mcq_(\d+)$/;

/**
 * Remaps the composite story keys the readers build, parsed from the suffix end:
 * `<storyId>_<chapterNumber>` and `<storyId>_<chapterNumber>_mcq_<questionNumber>`
 * (stories-question-controller, stories-controller). A story id may hold underscores and digits.
 * Each valid reading (the story part names a mapped story) is a candidate; the caller rejects two.
 */
function compositeCandidates(value: string, ctx: TransformContext): string[] {
  const out: string[] = [];
  const mcq = MCQ_KEY.exec(value);
  if (mcq) {
    const story = ctx.resolveReference(["stories"], mcq[1] ?? "");
    if (story !== null) out.push(`${story}_${mcq[2] ?? ""}_mcq_${mcq[3] ?? ""}`);
  }
  const chapter = CHAPTER_KEY.exec(value);
  if (chapter) {
    const story = ctx.resolveReference(["stories"], chapter[1] ?? "");
    if (story !== null) out.push(`${story}_${chapter[2] ?? ""}`);
  }
  return out;
}

/** True when an unresolved value is certainly a story composite key: an `_mcq_` key, or a chapter key of a chapter activity. */
function isCertainStoryKey(value: string, activityType: unknown): boolean {
  if (MCQ_KEY.test(value)) return true;
  return (activityType === "CHAPTER_READ" || activityType === "CHAPTER_RATING") && CHAPTER_KEY.test(value);
}

/** Options of `resolveActivityReference`. */
interface ReferenceOptions {
  /** Tables searched for a type the map does not list, and for an unlisted value. */
  fallbackTables: readonly string[];
  /** Ledger and goal references: an existing activity row id is authoritative first, and an id owned outside the type tables fails closed. */
  ledger: boolean;
}

/**
 * Remaps an activity, ledger, or goal reference. Order: (ledger only) an existing activity row id;
 * then every valid reading, namely the composite story key and a direct id among the tables the
 * activity type points at. Two different readings, or an id owned by two tables, fail closed. A
 * composite key whose story is not mapped fails closed; any other unknown value (a game id) stays.
 */
function resolveActivityReference(
  value: unknown,
  ctx: TransformContext,
  activityType: unknown,
  options: ReferenceOptions,
): unknown {
  if (typeof value !== "string" || value === "") return value;
  if (options.ledger) {
    const activity = ctx.resolveReference(["user_activity"], value);
    if (activity !== null) return activity;
  }
  const readings = new Set<string>(compositeCandidates(value, ctx));
  const typeTables = typeof activityType === "string" ? TARGETS_BY_ACTIVITY_TYPE[activityType] : undefined;
  const direct = ctx.resolveReference(typeTables ?? options.fallbackTables, value);
  if (direct !== null) readings.add(direct);
  if (readings.size > 1) {
    throw new LegacyTransformError("ambiguous reference: more than one valid reading");
  }
  const [only] = readings;
  if (only !== undefined) return only;
  if (typeTables !== undefined && ctx.resolveReference(options.fallbackTables, value) !== null) {
    if (options.ledger) throw new LegacyTransformError("reference names a row outside the tables of its activity type");
    return ctx.resolveReference(options.fallbackTables, value);
  }
  if (isCertainStoryKey(value, activityType)) {
    throw new LegacyTransformError("composite story key names no mapped story");
  }
  return value;
}

/** Remaps an activity target id. */
function resolveTarget(value: unknown, activityType: unknown, ctx: TransformContext): unknown {
  return resolveActivityReference(value, ctx, activityType, { fallbackTables: POLYMORPHIC_TARGETS, ledger: false });
}

/**
 * Remaps the typed id fields of an activity `details` object. Other keys stay as they are.
 * A JSON string stays a JSON string.
 */
function remapDetails(details: unknown, ctx: TransformContext): unknown {
  if (typeof details === "string") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(details);
    } catch {
      return details; // not JSON: nothing to remap
    }
    // A reference error (an ambiguous id) must propagate, so only the parse is guarded.
    return JSON.stringify(remapDetails(parsed, ctx));
  }
  if (details === null || typeof details !== "object" || Array.isArray(details)) return details;
  const out: Record<string, unknown> = { ...(details as Record<string, unknown>) };
  for (const [key, target] of Object.entries(DETAIL_REFERENCE_TABLES)) {
    const value = out[key];
    if (typeof value !== "string" || value === "") continue;
    out[key] =
      typeof target === "string"
        ? mapIdValue(target, value)
        : (ctx.resolveReference(target as readonly string[], value) ?? value);
  }
  return out;
}

/** Rounds a legacy double goal value to the integer the v2 column holds. Null stays undefined (default). */
function roundGoalValue(value: unknown): number | undefined {
  return value === null || value === undefined ? undefined : Math.round(Number(value));
}

/** Current game ids (`gameTypeEnum` in the domain package) by legacy label. game_rankings keep the legacy label. */
const CURRENT_GAME_IDS: Readonly<Record<string, string>> = {
  DRAGON_FLIGHT: "dragon-flight",
  MAGIC_DEFENSE: "magic-defense",
  RPG_BATTLE: "rpg-battle",
  RUNE_MATCH: "rune-match",
  WIZARD_VS_ZOMBIE: "wizard-vs-zombie",
  CASTLE_DEFENSE: "castle-defense",
  POTION_RUSH: "potion-rush",
  ENCHANTED_LIBRARY: "enchanted-library",
  DRAGON_RIDER: "dragon-rider",
};

const TS_COPY = { created_at: "createdAt", updated_at: "updatedAt" };
const CAMEL_TS_COPY = { createdAt: "createdAt", updatedAt: "updatedAt" };

/** Maps an xp ledger row and adds it to the per-activity sums. */
async function mapXpLog(row: LegacyRow, ctx: TransformContext): Promise<MappedRows> {
  const legacyId = required("XPLogs", row, "id");
  const userId = required("XPLogs", row, "user_id");
  ctx.requireMapped("users", userId);
  const activityId = required("XPLogs", row, "activity_id");
  const xp = Number(row["xp_earned"]);
  ctx.recordXpLog(legacyId, userId, activityId, xp);
  return {
    id: ctx.mapId("xp_logs", legacyId),
    userId,
    // An activity row id or a raw target id: both are remapped PKs now. Any other key (a game id) stays.
    activityId: resolveActivityReference(activityId, ctx, row["activity_type"], { fallbackTables: LEDGER_TARGETS, ledger: true }) as string,
    activityType: mapEnumLabel("ActivityType", required("XPLogs", row, "activity_type")),
    xpEarned: row["xp_earned"],
    ...copy(row, CAMEL_TS_COPY),
  };
}

const XP_COLUMNS = ["activity_id", "activity_type", "createdAt", "id", "updatedAt", "user_id", "xp_earned"];

const PHASES = Array.from({ length: 14 }, (_, i) => `phase${i + 1}`);

/** Maps a progress record (word or sentence) common fields. */
function mapRecordCommon(row: LegacyRow, ctx: TransformContext, table: string): LegacyRow {
  const userId = required(table, row, "user_id");
  ctx.requireMapped("users", userId);
  return {
    id: ctx.mapId(table, required(table, row, "id")),
    userId,
    articleId: optionalParent(ctx, "articles", row, "article_id"),
    storyId: derivedReference("stories", row, "story_id"),
    ...copy(row, {
      chapter_number: "chapterNumber",
      save_to_flashcard: "saveToFlashcard",
      difficulty: "difficulty",
      due: "due",
      elapsed_days: "elapsedDays",
      lapses: "lapses",
      reps: "reps",
      scheduled_days: "scheduledDays",
      stability: "stability",
      state: "state",
      ...TS_COPY,
    }),
  };
}

/**
 * The registry: one entry per legacy app table in mapping order, plus two derived entries
 * (`credential_accounts` from `users`, `game_completions` from `game_rankings`) and the
 * `xp_logs` alias. `sessions` and `_prisma_migrations` have no entry by design.
 */
export const tables: TableTransform[] = [
  {
    legacyTable: "schools",
    idTable: "schools",
    targetTable: "schools",
    drops: [],
    columns: ["country", "created_at", "district", "id", "name", "province", "updated_at"],
    async mapRow(row, ctx) {
      return strip({
        id: ctx.mapId("schools", required("schools", row, "id")),
        name: required("schools", row, "name"),
        country: orDefault(row, "country"),
        district: row["district"],
        province: row["province"],
        ...copy(row, TS_COPY),
      });
    },
  },
  {
    legacyTable: "users",
    idTable: "users",
    targetTable: "users",
    drops: ["onborda"],
    columns: [
      "cefr_level", "createdAt", "email", "email_verified", "expired_date", "id", "image", "level", "license_id",
      "name", "onborda", "password", "role", "school_id", "updatedAt", "xp",
    ],
    async mapRow(row, ctx) {
      const id = required("users", row, "id");
      const schoolId = optionalParent(ctx, "schools", row, "school_id");
      const licenseLegacy = optional(row, "license_id");
      // users.license_id has no foreign key. A license id with no license row becomes null, and the count
      // per missing id is reported (no user data). The runner registers every license id before mapping.
      let licenseId: string | null = null;
      if (licenseLegacy !== null) {
        if (ctx.resolveReference(["licenses"], licenseLegacy) !== null) {
          licenseId = mapIdValue("licenses", licenseLegacy);
        } else {
          ctx.recordMissingLicense(licenseLegacy);
        }
      }
      const name = optional(row, "name");
      const { username, displayUsername } = deriveUsername({ id, email: optional(row, "email") }, ctx);
      ctx.registerUser(id, name, schoolId);
      return strip({
        id,
        username,
        displayUsername,
        name,
        email: row["email"],
        image: row["image"],
        role: mapEnumLabel("Role", required("users", row, "role")),
        schoolId,
        licenseId,
        expiredDate: row["expired_date"],
        level: orDefault(row, "level"),
        cefrLevel: orDefault(row, "cefr_level"),
        xp: orDefault(row, "xp"),
        password: await ctx.passwordFor(id, optional(row, "password")),
        emailVerified: row["email_verified"],
        ...copy(row, CAMEL_TS_COPY),
      });
    },
  },
  {
    legacyTable: "accounts",
    targetTable: "accounts",
    drops: ["id_token", "scope", "session_state", "token_type", "type"],
    columns: [
      "access_token", "expires_at", "id", "id_token", "provider", "provider_account_id", "refresh_token", "scope",
      "session_state", "token_type", "type", "user_id",
    ],
    async mapRow(row, ctx) {
      const legacyId = required("accounts", row, "id");
      const userId = required("accounts", row, "user_id");
      ctx.requireMapped("users", userId);
      const provider = required("accounts", row, "provider");
      const subject = row["provider_account_id"];
      const expiresAt = row["expires_at"];
      const common = {
        userId,
        accessToken: row["access_token"],
        refreshToken: row["refresh_token"],
        accessTokenExpiresAt: expiresAt === null || expiresAt === undefined ? null : new Date(Number(expiresAt) * 1000),
      };
      if (provider === "google") {
        if (typeof subject !== "string" || subject === "") {
          throw new LegacyTransformError("a Google account has no subject");
        }
        ctx.linkGoogleSubject(userId, subject);
        return { id: `google_${subject}`, providerId: "google", ...common };
      }
      if (provider === "credentials") {
        ctx.markCredentialAccount(userId);
        const password = (await ctx.peekPassword(userId)) ?? null;
        return { id: legacyId, providerId: "credential", password, ...common };
      }
      throw new LegacyTransformError("unknown account provider");
    },
  },
  {
    // Derived: every user with a password gets the credential account row the sign-in reads.
    legacyTable: "credential_accounts",
    targetTable: "accounts",
    sourceTable: "users",
    drops: [],
    columns: [
      "cefr_level", "createdAt", "email", "email_verified", "expired_date", "id", "image", "level", "license_id",
      "name", "onborda", "password", "role", "school_id", "updatedAt", "xp",
    ],
    async mapRow(row, ctx) {
      const userId = required("users", row, "id");
      if (ctx.hasCredentialAccount(userId)) return null;
      const password = await ctx.passwordFor(userId, optional(row, "password"));
      if (password === null) return null;
      return { id: `${userId}_credential`, userId, providerId: "credential", password };
    },
  },
  {
    legacyTable: "licenses",
    idTable: "licenses",
    targetTable: "licenses",
    drops: [],
    columns: [
      "createdAt", "expiresAt", "feature_flags", "id", "key", "licenseType", "maxUsers", "owner_user_id",
      "schoolName", "school_id", "updatedAt", "used_licenses",
    ],
    async mapRow(row, ctx) {
      const licenseType = mapEnumLabel("LicenseType", required("licenses", row, "licenseType"));
      const owner = optional(row, "owner_user_id");
      if (owner !== null) ctx.requireMapped("users", owner);
      return strip({
        id: ctx.mapId("licenses", required("licenses", row, "id")),
        key: required("licenses", row, "key"),
        maxUsers: orDefault(row, "maxUsers"),
        usedLicenses: row["used_licenses"],
        licenseType,
        subscription: licenseType,
        ownerUserId: owner,
        schoolName: required("licenses", row, "schoolName"),
        schoolId: optionalParent(ctx, "schools", row, "school_id"),
        featureFlags: orDefault(row, "feature_flags"),
        expiresAt: row["expiresAt"],
        expiryDate: row["expiresAt"],
        ...copy(row, CAMEL_TS_COPY),
      });
    },
  },
  {
    legacyTable: "license_on_users",
    targetTable: "license_on_users",
    drops: [],
    columns: ["activateAt", "licenseId", "userId"],
    keyProps: ["userId", "licenseId"],
    async mapRow(row, ctx) {
      const userId = required("license_on_users", row, "userId");
      ctx.requireMapped("users", userId);
      return {
        userId,
        licenseId: ctx.requireMapped("licenses", required("license_on_users", row, "licenseId")),
        activateAt: row["activateAt"],
      };
    },
  },
  {
    legacyTable: "classrooms",
    idTable: "classrooms",
    targetTable: "classrooms",
    drops: [],
    columns: [
      "archived", "class_code", "classroom_name", "code_expires_at", "createdAt", "created_by", "grade", "id",
      "school_id", "teacher_id", "updatedAt",
    ],
    async mapRow(row, ctx) {
      const legacyId = required("classrooms", row, "id");
      const teacherId = required("classrooms", row, "teacher_id");
      ctx.requireMapped("users", teacherId);
      const createdBy = optional(row, "created_by");
      if (createdBy !== null) ctx.requireMapped("users", createdBy);
      ctx.linkClassroomTeacher(legacyId, teacherId, ctx.userName(teacherId));
      return strip({
        id: ctx.mapId("classrooms", legacyId),
        name: required("classrooms", row, "classroom_name"),
        schoolId: optionalParent(ctx, "schools", row, "school_id"),
        teacherId,
        createdBy,
        classCode: row["class_code"],
        codeExpiresAt: row["code_expires_at"],
        grade: row["grade"],
        archived: row["archived"] ?? false,
        ...copy(row, CAMEL_TS_COPY),
      });
    },
  },
  {
    legacyTable: "classroomStudents",
    targetTable: "classroom_students",
    drops: [],
    columns: ["classroom_id", "createdAt", "id", "student_id"],
    async mapRow(row, ctx) {
      const studentId = required("classroomStudents", row, "student_id");
      ctx.requireMapped("users", studentId);
      return {
        id: ctx.mapId("classroom_students", required("classroomStudents", row, "id")),
        classroomId: ctx.requireMapped("classrooms", required("classroomStudents", row, "classroom_id")),
        studentId,
        joinedAt: row["createdAt"],
      };
    },
  },
  {
    legacyTable: "classroomTeachers",
    targetTable: "classroom_teachers",
    drops: [],
    columns: ["classroom_id", "createdAt", "id", "role", "teacher_id"],
    async mapRow(row, ctx) {
      const teacherId = required("classroomTeachers", row, "teacher_id");
      ctx.requireMapped("users", teacherId);
      return {
        id: ctx.mapId("classroom_teachers", required("classroomTeachers", row, "id")),
        classroomId: ctx.requireMapped("classrooms", required("classroomTeachers", row, "classroom_id")),
        teacherId,
        role: mapEnumLabel("TeacherRole", required("classroomTeachers", row, "role")),
        createdAt: row["createdAt"],
      };
    },
  },
  {
    legacyTable: "article",
    idTable: "articles",
    targetTable: "articles",
    drops: [],
    columns: [
      "audio_url", "audio_word_url", "author_id", "cefr_level", "createdAt", "genre", "id", "image_description",
      "is_public", "passage", "ra_level", "rating", "sentences", "sub_genre", "summary", "title",
      "translated_passage", "translated_summary", "type", "updatedAt", "words",
    ],
    async mapRow(row, ctx) {
      const passage = optional(row, "passage");
      const summary = optional(row, "summary");
      const content = passage ?? summary;
      if (content === null) throw new LegacyTransformError("article has no passage or summary");
      const author = optional(row, "author_id");
      if (author !== null) ctx.requireMapped("users", author);
      const isPublic = row["is_public"] ?? false;
      return strip({
        id: ctx.mapId("articles", required("article", row, "id")),
        title: required("article", row, "title"),
        content,
        passage,
        summary,
        level: row["ra_level"],
        raLevel: row["ra_level"],
        cefrLevel: row["cefr_level"],
        type: row["type"],
        genre: row["genre"],
        subGenre: row["sub_genre"],
        translatedSummary: row["translated_summary"],
        translatedPassage: row["translated_passage"],
        imageDescription: row["image_description"],
        rating: row["rating"],
        audioUrl: row["audio_url"],
        audioWordUrl: row["audio_word_url"],
        sentences: row["sentences"],
        words: row["words"],
        authorId: author,
        isPublic,
        published: isPublic,
        isPublished: isPublic,
        ...copy(row, CAMEL_TS_COPY),
      });
    },
  },
  {
    legacyTable: "MultipleChoiceQuestion",
    idTable: "multiple_choice_questions",
    targetTable: "multiple_choice_questions",
    drops: [],
    columns: ["answer", "article_id", "chapter_id", "createdAt", "id", "options", "question", "textual_evidence", "updatedAt"],
    async mapRow(row, ctx) {
      const options = row["options"];
      if (!Array.isArray(options)) throw new LegacyTransformError("MultipleChoiceQuestion options are not an array");
      const answer = optional(row, "answer");
      const correctAnswer = answer === null ? -1 : options.indexOf(answer);
      if (correctAnswer < 0) throw new LegacyTransformError("MultipleChoiceQuestion answer is not in its options");
      return {
        id: ctx.mapId("multiple_choice_questions", required("MultipleChoiceQuestion", row, "id")),
        articleId: optionalParent(ctx, "articles", row, "article_id"),
        chapterId: derivedReference("chapters", row, "chapter_id"),
        question: required("MultipleChoiceQuestion", row, "question"),
        options,
        answer,
        textualEvidence: row["textual_evidence"],
        correctAnswer,
        order: 0,
        ...copy(row, CAMEL_TS_COPY),
      };
    },
  },
  {
    legacyTable: "ShortAnswerQuestion",
    idTable: "short_answer_questions",
    targetTable: "short_answer_questions",
    drops: [],
    columns: ["answer", "article_id", "chapter_id", "createdAt", "id", "question", "updatedAt"],
    async mapRow(row, ctx) {
      return {
        id: ctx.mapId("short_answer_questions", required("ShortAnswerQuestion", row, "id")),
        articleId: optionalParent(ctx, "articles", row, "article_id"),
        chapterId: derivedReference("chapters", row, "chapter_id"),
        question: required("ShortAnswerQuestion", row, "question"),
        answer: row["answer"],
        order: 0,
        ...copy(row, CAMEL_TS_COPY),
      };
    },
  },
  {
    legacyTable: "LongAnswerQuestion",
    idTable: "long_answer_questions",
    targetTable: "long_answer_questions",
    drops: [],
    columns: ["article_id", "chapter_id", "createdAt", "id", "question", "updatedAt"],
    async mapRow(row, ctx) {
      return {
        id: ctx.mapId("long_answer_questions", required("LongAnswerQuestion", row, "id")),
        articleId: optionalParent(ctx, "articles", row, "article_id"),
        chapterId: derivedReference("chapters", row, "chapter_id"),
        question: required("LongAnswerQuestion", row, "question"),
        ...copy(row, CAMEL_TS_COPY),
      };
    },
  },
  {
    legacyTable: "stories",
    idTable: "stories",
    targetTable: "stories",
    drops: [],
    columns: [
      "author_id", "average_rating", "cefr_level", "created_at", "genre", "id", "image_description", "is_public",
      "ra_level", "rating", "story_bible", "subgenre", "summary", "title", "translated_summary", "type", "updated_at",
    ],
    async mapRow(row, ctx) {
      return strip({
        id: ctx.mapId("stories", required("stories", row, "id")),
        title: required("stories", row, "title"),
        isPublic: orDefault(row, "is_public"),
        ...copy(row, {
          summary: "summary",
          type: "type",
          genre: "genre",
          subgenre: "subgenre",
          ra_level: "raLevel",
          cefr_level: "cefrLevel",
          rating: "rating",
          average_rating: "averageRating",
          author_id: "authorId",
          image_description: "imageDescription",
          story_bible: "storyBible",
          translated_summary: "translatedSummary",
          ...TS_COPY,
        }),
      });
    },
  },
  {
    legacyTable: "chapters",
    idTable: "chapters",
    targetTable: "chapters",
    drops: [],
    columns: [
      "audio_url", "audio_word_url", "author_id", "cefr_level", "chapter_number", "created_at", "genre", "id",
      "image_description", "is_public", "passage", "ra_level", "rating", "sentences", "story_id", "sub_genre",
      "summary", "title", "translated_passage", "translated_summary", "type", "updated_at", "user_rating_count",
      "word_count", "words",
    ],
    async mapRow(row, ctx) {
      return strip({
        id: ctx.mapId("chapters", required("chapters", row, "id")),
        storyId: ctx.requireMapped("stories", required("chapters", row, "story_id")),
        title: required("chapters", row, "title"),
        isPublic: orDefault(row, "is_public"),
        ...copy(row, {
          chapter_number: "chapterNumber",
          summary: "summary",
          audio_url: "audioUrl",
          rating: "rating",
          user_rating_count: "userRatingCount",
          word_count: "wordCount",
          sentences: "sentences",
          words: "words",
          image_description: "imageDescription",
          audio_word_url: "audioWordUrl",
          author_id: "authorId",
          cefr_level: "cefrLevel",
          genre: "genre",
          passage: "passage",
          ra_level: "raLevel",
          sub_genre: "subGenre",
          translated_passage: "translatedPassage",
          translated_summary: "translatedSummary",
          type: "type",
          ...TS_COPY,
        }),
      });
    },
  },
  {
    legacyTable: "story_timepoints",
    targetTable: "story_timepoints",
    drops: [],
    columns: ["chapter_number", "created_at", "id", "story_id", "timepoints", "updated_at"],
    async mapRow(row, ctx) {
      return {
        id: ctx.mapId("story_timepoints", required("story_timepoints", row, "id")),
        storyId: ctx.requireMapped("stories", required("story_timepoints", row, "story_id")),
        ...copy(row, { chapter_number: "chapterNumber", timepoints: "timepoints", ...TS_COPY }),
      };
    },
  },
  {
    legacyTable: "story_records",
    targetTable: "story_records",
    drops: [],
    columns: ["created_at", "id", "level", "rated", "score", "status", "story_id", "title", "updated_at", "user_id"],
    async mapRow(row, ctx) {
      const userId = required("story_records", row, "user_id");
      ctx.requireMapped("users", userId);
      return {
        id: ctx.mapId("story_records", required("story_records", row, "id")),
        userId,
        storyId: ctx.requireMapped("stories", required("story_records", row, "story_id")),
        status: mapEnumLabel("QuizStatus", required("story_records", row, "status")),
        ...copy(row, { title: "title", level: "level", rated: "rated", score: "score", ...TS_COPY }),
      };
    },
  },
  {
    legacyTable: "chapter_trackings",
    targetTable: "chapter_trackings",
    drops: [],
    columns: [
      "chapter_number", "created_at", "id", "level", "rated", "scores", "status", "story_id", "title", "updated_at",
      "user_id",
    ],
    async mapRow(row, ctx) {
      const userId = required("chapter_trackings", row, "user_id");
      ctx.requireMapped("users", userId);
      return {
        id: ctx.mapId("chapter_trackings", required("chapter_trackings", row, "id")),
        userId,
        storyId: ctx.requireMapped("stories", required("chapter_trackings", row, "story_id")),
        status: mapEnumLabel("QuizStatus", required("chapter_trackings", row, "status")),
        ...copy(row, {
          chapter_number: "chapterNumber",
          title: "title",
          level: "level",
          rated: "rated",
          scores: "scores",
          ...TS_COPY,
        }),
      };
    },
  },
  {
    legacyTable: "story_assignments",
    targetTable: "story_assignments",
    drops: [],
    columns: [
      "article_id", "classroom_id", "created_at", "description", "due_date", "id", "status", "story_id", "title",
      "updated_at", "user_id",
    ],
    async mapRow(row, ctx) {
      const userId = optional(row, "user_id");
      if (userId !== null) ctx.requireMapped("users", userId);
      return {
        id: ctx.mapId("story_assignments", required("story_assignments", row, "id")),
        classroomId: ctx.requireMapped("classrooms", required("story_assignments", row, "classroom_id")),
        storyId: ctx.requireMapped("stories", required("story_assignments", row, "story_id")),
        articleId: optionalParent(ctx, "articles", row, "article_id"),
        userId,
        status: mapEnumLabel("Status", required("story_assignments", row, "status")),
        ...copy(row, { title: "title", description: "description", due_date: "dueDate", ...TS_COPY }),
      };
    },
  },
  {
    legacyTable: "lesson_records",
    targetTable: "lesson_records",
    drops: [],
    columns: ["article_id", "created_at", "id", ...PHASES, "updated_at", "user_id"],
    async mapRow(row, ctx) {
      const userId = required("lesson_records", row, "user_id");
      ctx.requireMapped("users", userId);
      return {
        id: ctx.mapId("lesson_records", required("lesson_records", row, "id")),
        userId,
        articleId: ctx.requireMapped("articles", required("lesson_records", row, "article_id")),
        ...copy(row, { ...Object.fromEntries(PHASES.map((phase) => [phase, phase])), ...TS_COPY }),
      };
    },
  },
  {
    legacyTable: "assignments",
    idTable: "assignments",
    targetTable: "assignments",
    drops: [],
    columns: ["article_id", "classroom_id", "createdAt", "description", "due_date", "id", "title", "updatedAt"],
    async mapRow(row, ctx) {
      const classroomLegacy = required("assignments", row, "classroom_id");
      const classroomId = ctx.requireMapped("classrooms", classroomLegacy);
      const teacher = ctx.teacherOf(classroomLegacy);
      if (!teacher) throw new LegacyTransformError("classroom has no linked teacher");
      return {
        id: ctx.mapId("assignments", required("assignments", row, "id")),
        title: required("assignments", row, "title"),
        classroomId,
        teacherId: teacher.teacherId,
        teacherName: teacher.teacherName,
        articleId: optionalParent(ctx, "articles", row, "article_id"),
        type: "article",
        description: row["description"],
        dueDate: row["due_date"],
        ...copy(row, CAMEL_TS_COPY),
      };
    },
  },
  {
    legacyTable: "student_assignments",
    targetTable: "student_assignments",
    drops: [],
    columns: ["assignment_id", "completed_at", "createdAt", "id", "score", "started_at", "status", "student_id", "updatedAt"],
    async mapRow(row, ctx) {
      const studentId = required("student_assignments", row, "student_id");
      ctx.requireMapped("users", studentId);
      const status = optional(row, "status");
      return {
        id: ctx.mapId("student_assignments", required("student_assignments", row, "id")),
        assignmentId: ctx.requireMapped("assignments", required("student_assignments", row, "assignment_id")),
        studentId,
        status: status === null ? null : mapEnumLabel("Status", status),
        completed: status === "COMPLETED" || (row["completed_at"] ?? null) !== null,
        completedAt: row["completed_at"],
        startedAt: row["started_at"],
        score: row["score"],
        ...copy(row, CAMEL_TS_COPY),
      };
    },
  },
  {
    legacyTable: "assignment_notifications",
    targetTable: "assignment_notifications",
    drops: [],
    columns: ["assignment_id", "created_at", "id", "is_noticed", "student_id", "teacher_id", "updated_at"],
    async mapRow(row, ctx) {
      const studentId = required("assignment_notifications", row, "student_id");
      const teacherId = required("assignment_notifications", row, "teacher_id");
      ctx.requireMapped("users", studentId);
      ctx.requireMapped("users", teacherId);
      return {
        id: ctx.mapId("assignment_notifications", required("assignment_notifications", row, "id")),
        assignmentId: ctx.requireMapped("assignments", required("assignment_notifications", row, "assignment_id")),
        studentId,
        teacherId,
        ...copy(row, { is_noticed: "isNoticed", ...TS_COPY }),
      };
    },
  },
  {
    legacyTable: "XPLogs",
    targetTable: "xp_logs",
    drops: [],
    columns: XP_COLUMNS,
    mapRow: mapXpLog,
  },
  {
    // Alias of XPLogs: the runner skips it.
    legacyTable: "xp_logs",
    targetTable: "xp_logs",
    sourceTable: "XPLogs",
    inRunner: false,
    drops: [],
    columns: XP_COLUMNS,
    mapRow: mapXpLog,
  },
  {
    legacyTable: "UserActivity",
    idTable: "user_activity",
    targetTable: "user_activity",
    drops: [],
    columns: ["activity_type", "completed", "createdAt", "details", "id", "target_id", "timer", "updatedAt", "user_id"],
    async mapRow(row, ctx) {
      const legacyId = required("UserActivity", row, "id");
      const userId = required("UserActivity", row, "user_id");
      ctx.requireMapped("users", userId);
      return {
        id: ctx.mapId("user_activity", legacyId),
        userId,
        activityType: mapEnumLabel("ActivityType", required("UserActivity", row, "activity_type")),
        xpEarned: ctx.xpByUserActivity.get(`${userId}|${legacyId}`) ?? 0,
        completed: row["completed"],
        // A target is an article, story, chapter, question, classroom, or assignment id: all remapped PKs now.
        targetId: resolveTarget(row["target_id"], row["activity_type"], ctx),
        timer: row["timer"],
        details: remapDetails(row["details"], ctx),
        ...copy(row, CAMEL_TS_COPY),
      };
    },
  },
  {
    legacyTable: "game_rankings",
    targetTable: "game_rankings",
    drops: [],
    columns: ["created_at", "difficulty", "game_type", "id", "total_xp", "updated_at", "user_id"],
    async mapRow(row, ctx) {
      const userId = required("game_rankings", row, "user_id");
      ctx.requireMapped("users", userId);
      return {
        id: ctx.mapId("game_rankings", required("game_rankings", row, "id")),
        userId,
        gameType: mapEnumLabel("GameType", required("game_rankings", row, "game_type")),
        ...copy(row, { difficulty: "difficulty", total_xp: "totalXp", ...TS_COPY }),
      };
    },
  },
  {
    // Derived: one completion row per ranking row (open point 5). The ledger already holds the XP.
    legacyTable: "game_completions",
    targetTable: "game_completions",
    sourceTable: "game_rankings",
    drops: [],
    columns: ["created_at", "difficulty", "game_type", "id", "total_xp", "updated_at", "user_id"],
    async mapRow(row, ctx) {
      const legacyId = required("game_rankings", row, "id");
      const userId = required("game_rankings", row, "user_id");
      const legacyGame = mapEnumLabel("GameType", required("game_rankings", row, "game_type"));
      const gameType = CURRENT_GAME_IDS[legacyGame];
      if (gameType === undefined) throw new LegacyTransformError("no current game id for a legacy game type");
      const schoolId = ctx.userSchool(userId) ?? ctx.reservedSchoolId;
      if (schoolId === undefined) {
        throw new LegacyTransformError("game completion has no school and no reserved school");
      }
      return {
        id: ctx.mapId("game_completions", legacyId),
        schoolId,
        userId,
        gameType,
        difficulty: required("game_rankings", row, "difficulty"),
        score: 0,
        accuracy: 0,
        correctAnswers: 0,
        totalAttempts: 0,
        duration: 0,
        victory: false,
        xpEarned: row["total_xp"] ?? 0,
        activityId: `game:${gameType}:cutover-${legacyId}`,
        createdAt: row["created_at"],
      };
    },
  },
  {
    legacyTable: "user_word_records",
    targetTable: "user_word_records",
    drops: [],
    columns: [
      "article_id", "chapter_number", "created_at", "difficulty", "due", "elapsed_days", "id", "lapses", "reps",
      "save_to_flashcard", "scheduled_days", "stability", "state", "story_id", "updated_at", "user_id", "word",
    ],
    async mapRow(row, ctx) {
      return { ...mapRecordCommon(row, ctx, "user_word_records"), word: row["word"] };
    },
  },
  {
    legacyTable: "user_sentence_records",
    targetTable: "user_sentence_records",
    drops: [],
    columns: [
      "article_id", "audio_url", "chapter_number", "created_at", "difficulty", "due", "elapsed_days",
      "end_timepoint", "id", "lapses", "reps", "save_to_flashcard", "scheduled_days", "sentence", "sn", "stability",
      "state", "story_id", "timepoint", "translation", "update_score", "updated_at", "user_id",
    ],
    async mapRow(row, ctx) {
      return {
        ...mapRecordCommon(row, ctx, "user_sentence_records"),
        ...copy(row, {
          sentence: "sentence",
          translation: "translation",
          sn: "sn",
          timepoint: "timepoint",
          end_timepoint: "endTimepoint",
          audio_url: "audioUrl",
          update_score: "updateScore",
        }),
      };
    },
  },
  {
    legacyTable: "learning_goals",
    idTable: "learning_goals",
    targetTable: "learning_goals",
    drops: [],
    columns: [
      "completed_at", "created_at", "current_value", "description", "goal_type", "id", "is_recurring", "metadata",
      "priority", "recurring_period", "start_date", "status", "target_date", "target_value", "title", "unit",
      "updated_at", "user_id",
    ],
    async mapRow(row, ctx) {
      const userId = required("learning_goals", row, "user_id");
      ctx.requireMapped("users", userId);
      const period = optional(row, "recurring_period");
      return {
        id: ctx.mapId("learning_goals", required("learning_goals", row, "id")),
        userId,
        goalType: mapEnumLabel("GoalType", required("learning_goals", row, "goal_type")),
        status: mapEnumLabel("GoalStatus", required("learning_goals", row, "status")),
        priority: mapEnumLabel("GoalPriority", required("learning_goals", row, "priority")),
        recurringPeriod: period === null ? null : mapEnumLabel("RecurringPeriod", period),
        // The v2 columns are integers; the legacy values are doubles. Half rounds up.
        targetValue: roundGoalValue(row["target_value"]),
        currentValue: roundGoalValue(row["current_value"]),
        ...copy(row, {
          title: "title",
          description: "description",
          unit: "unit",
          start_date: "startDate",
          target_date: "targetDate",
          completed_at: "completedAt",
          is_recurring: "isRecurring",
          metadata: "metadata",
          ...TS_COPY,
        }),
      };
    },
  },
  {
    legacyTable: "goal_milestones",
    targetTable: "goal_milestones",
    drops: [],
    columns: ["achieved_at", "created_at", "description", "goal_id", "id", "order", "target_value", "title"],
    async mapRow(row, ctx) {
      return {
        id: ctx.mapId("goal_milestones", required("goal_milestones", row, "id")),
        goalId: ctx.requireMapped("learning_goals", required("goal_milestones", row, "goal_id")),
        title: required("goal_milestones", row, "title"),
        ...copy(row, {
          description: "description",
          target_value: "targetValue",
          order: "order",
          achieved_at: "achievedAt",
          created_at: "createdAt",
        }),
      };
    },
  },
  {
    legacyTable: "goal_progress_logs",
    targetTable: "goal_progress_logs",
    drops: [],
    columns: [
      "activity_id", "activity_type", "created_at", "goal_id", "id", "new_value", "note", "previous_value", "value",
    ],
    async mapRow(row, ctx) {
      const activityType = optional(row, "activity_type");
      return {
        id: ctx.mapId("goal_progress_logs", required("goal_progress_logs", row, "id")),
        goalId: ctx.requireMapped("learning_goals", required("goal_progress_logs", row, "goal_id")),
        activityType: activityType === null ? null : mapEnumLabel("ActivityType", activityType),
        ...copy(row, {
          value: "value",
          previous_value: "previousValue",
          new_value: "newValue",
          note: "note",
          created_at: "createdAt",
        }),
        activityId: resolveActivityReference(row["activity_id"], ctx, row["activity_type"], { fallbackTables: LEDGER_TARGETS, ledger: true }),
      };
    },
  },
  {
    legacyTable: "ai_insights",
    targetTable: "ai_insights",
    drops: [],
    columns: [
      "action_taken", "classroom_id", "confidence", "created_at", "data", "description", "dismissed", "dismissed_at",
      "generated_by", "id", "insight_type", "license_id", "model_version", "priority", "scope", "title", "updated_at",
      "user_id", "valid_until",
    ],
    async mapRow(row, ctx) {
      // An insight of a user that is not in `users` cannot keep its foreign key: it is left out and counted.
      const insightUser = optional(row, "user_id");
      if (insightUser !== null && ctx.resolveReference(["users"], insightUser) === null) {
        ctx.recordExclusion("ai_insights");
        return null;
      }
      return {
        id: ctx.mapId("ai_insights", required("ai_insights", row, "id")),
        insightType: mapEnumLabel("AIInsightType", required("ai_insights", row, "insight_type")),
        classroomId: derivedReference("classrooms", row, "classroom_id"),
        licenseId: derivedReference("licenses", row, "license_id"),
        scope: mapEnumLabel("AIInsightScope", required("ai_insights", row, "scope")),
        priority: mapEnumLabel("AIInsightPriority", required("ai_insights", row, "priority")),
        ...copy(row, {
          title: "title",
          description: "description",
          confidence: "confidence",
          data: "data",
          user_id: "userId",
          generated_by: "generatedBy",
          model_version: "modelVersion",
          dismissed: "dismissed",
          dismissed_at: "dismissedAt",
          action_taken: "actionTaken",
          valid_until: "validUntil",
          ...TS_COPY,
        }),
      };
    },
  },
  {
    legacyTable: "ai_insight_cache",
    targetTable: "ai_insight_cache",
    drops: [],
    columns: ["cache_key", "created_at", "expires_at", "id", "insights", "metrics", "scope", "updated_at"],
    async mapRow(row, ctx) {
      return {
        id: ctx.mapId("ai_insight_cache", required("ai_insight_cache", row, "id")),
        scope: mapEnumLabel("AIInsightScope", required("ai_insight_cache", row, "scope")),
        ...copy(row, {
          cache_key: "cacheKey",
          insights: "insights",
          metrics: "metrics",
          expires_at: "expiresAt",
          ...TS_COPY,
        }),
      };
    },
  },
  {
    legacyTable: "genre_adjacencies",
    targetTable: "genre_adjacencies",
    drops: [],
    columns: ["adjacent_genre", "created_at", "id", "primary_genre", "updated_at", "weight"],
    async mapRow(row, ctx) {
      return {
        id: ctx.mapId("genre_adjacencies", required("genre_adjacencies", row, "id")),
        ...copy(row, {
          primary_genre: "primaryGenre",
          adjacent_genre: "adjacentGenre",
          weight: "weight",
          ...TS_COPY,
        }),
      };
    },
  },
  {
    legacyTable: "ra_cefr_mappings",
    targetTable: "ra_cefr_mappings",
    drops: [],
    columns: ["cefr_level", "created_at", "id", "ra_level", "updated_at"],
    async mapRow(row, ctx) {
      return {
        id: ctx.mapId("ra_cefr_mappings", required("ra_cefr_mappings", row, "id")),
        ...copy(row, { ra_level: "raLevel", cefr_level: "cefrLevel", ...TS_COPY }),
      };
    },
  },
  {
    legacyTable: "verification_tokens",
    targetTable: "verification_tokens",
    drops: [],
    columns: ["expires", "identifier", "token"],
    keyProps: ["identifier", "token"],
    async mapRow(row) {
      return copy(row, { identifier: "identifier", token: "token", expires: "expires" });
    },
  },
];

/** Target tables in foreign-key write order. */
export const WRITE_ORDER: readonly string[] = [
  "schools",
  "users",
  "accounts",
  "licenses",
  "license_on_users",
  "classrooms",
  "classroom_students",
  "classroom_teachers",
  "articles",
  "multiple_choice_questions",
  "short_answer_questions",
  "long_answer_questions",
  "stories",
  "chapters",
  "story_timepoints",
  "story_records",
  "chapter_trackings",
  "story_assignments",
  "lesson_records",
  "assignments",
  "student_assignments",
  "assignment_notifications",
  "user_activity",
  "xp_logs",
  "game_rankings",
  "game_completions",
  "user_word_records",
  "user_sentence_records",
  "learning_goals",
  "goal_milestones",
  "goal_progress_logs",
  "ai_insights",
  "ai_insight_cache",
  "genre_adjacencies",
  "ra_cefr_mappings",
  "verification_tokens",
];
