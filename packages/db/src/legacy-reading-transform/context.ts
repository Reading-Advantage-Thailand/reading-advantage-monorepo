import { LegacyTransformError } from "./errors.js";
import { mapIdValue } from "./ids.js";
import { transformPassword, type PasswordHasher } from "./passwords.js";

/** One legacy row as read from the dump. */
export type LegacyRow = Record<string, unknown>;

/** Teacher fields linked to a classroom. */
export interface ClassroomTeacher {
  teacherId: string;
  teacherName: string | null;
}

/** State shared by the table transforms of one run. */
export interface TransformContext {
  /** Maps a legacy id to a target uuid and records the parent as present. */
  mapId(table: string, legacyId: string): string;
  /** Returns the mapped id of a parent. Throws when the parent row was never mapped (a derived id alone does not count). */
  requireMapped(table: string, legacyId: string): string;
  /** Finds the mapped id of a legacy id among the named tables, or null when no mapped row owns the id. */
  resolveReference(tables: readonly string[], legacyId: string): string | null;
  /** Records a username that already exists on the target. A derived name that equals it fails closed. */
  registerUsername(name: string): void;
  /** Binds one Google subject to one user. A second subject for the user or a second user for the subject throws. */
  linkGoogleSubject(userId: string, subject: string): void;
  /** Links a classroom to its teacher, for the assignment teacher fields. */
  linkClassroomTeacher(classroomId: string, teacherId: string, teacherName: string | null): void;
  /** Returns the stored name of a mapped user, or null. */
  userName(userId: string): string | null;
  /** Returns the mapped school id of a mapped user, or null. */
  userSchool(userId: string): string | null;
  /** Sums of `xp_logs.xp_earned` keyed `<userId>|<activityId>`. */
  xpByUserActivity: Map<string, number>;
  /** Hasher for plain-text passwords. */
  hashPassword: PasswordHasher;
  /** School id used when a user has no school (decision D9). */
  reservedSchoolId: string | undefined;
  /** Records a mapped user with its name and mapped school. */
  registerUser(userId: string, name: string | null, schoolId: string | null): void;
  /** Returns the teacher linked to a classroom, or undefined. */
  teacherOf(classroomId: string): ClassroomTeacher | undefined;
  /** Adds one xp log to the sums. A second call with the same legacy log id changes nothing. */
  recordXpLog(logId: string, userId: string, activityId: string, xp: number): void;
  /** Returns the transformed password of a user, hashing once per user. */
  passwordFor(userId: string, stored: string | null | undefined): Promise<string | null>;
  /** Returns the transformed password of a user when `passwordFor` already ran for the user. */
  peekPassword(userId: string): Promise<string | null> | undefined;
  /** Records a user that already has a credential account row. */
  markCredentialAccount(userId: string): void;
  /** Reports whether a user already has a credential account row. */
  hasCredentialAccount(userId: string): boolean;
  /** Names handed out by the username rule in this run, by user id. */
  derivedUsernames: Map<string, string>;
  /** Local parts and fallback names already handed out in this run. */
  usedUsernames: Set<string>;
  /** Names registered as existing on the target. */
  takenUsernames: Set<string>;
  /** Rows a transform left out on purpose, by target table (reported as an expected difference). */
  exclusions: Map<string, number>;
  /** Counts a row left out of a table on purpose. */
  recordExclusion(table: string): void;
  /** Users per legacy license id that has no license row (the target license becomes null). */
  missingLicenses: Map<string, number>;
  /** Counts one user whose legacy license id has no license row. */
  recordMissingLicense(legacyLicenseId: string): void;
}

/** Options for `createTransformContext`. */
export interface TransformContextOptions {
  /** Hasher for plain-text passwords. */
  hashPassword: PasswordHasher;
  /** Reserved school id (decision D9). */
  reservedSchoolId?: string;
}

/**
 * Creates the context of one transform run.
 * @param options Hasher and the reserved school id.
 * @returns A fresh context with empty maps.
 */
export function createTransformContext(options: TransformContextOptions): TransformContext {
  const mapped = new Map<string, string>();
  const byTable = new Map<string, Map<string, string>>();
  const names = new Map<string, string | null>();
  const schools = new Map<string, string | null>();
  const subjectByUser = new Map<string, string>();
  const userBySubject = new Map<string, string>();
  const teachers = new Map<string, ClassroomTeacher>();
  const seenXpLogs = new Set<string>();
  const passwords = new Map<string, Promise<string | null>>();
  const credentialUsers = new Set<string>();

  return {
    mapId(table, legacyId) {
      const id = mapIdValue(table, legacyId);
      mapped.set(`${table}:${legacyId}`, id);
      let ids = byTable.get(table);
      if (!ids) {
        ids = new Map<string, string>();
        byTable.set(table, ids);
      }
      ids.set(legacyId, id);
      return id;
    },
    requireMapped(table, legacyId) {
      const id = mapped.get(`${table}:${legacyId}`);
      if (id === undefined) {
        throw new LegacyTransformError(`missing parent row in ${table}`);
      }
      return id;
    },
    resolveReference(tableNames, legacyId) {
      let found: string | null = null;
      for (const table of tableNames) {
        const id = byTable.get(table)?.get(legacyId);
        if (id === undefined) continue;
        if (found !== null && found !== id) {
          // One legacy id owned by two tables must not resolve to the first one.
          throw new LegacyTransformError("ambiguous reference: one id belongs to more than one table");
        }
        found = id;
      }
      return found;
    },
    registerUsername(name) {
      this.takenUsernames.add(name.toLowerCase());
    },
    linkGoogleSubject(userId, subject) {
      const knownSubject = subjectByUser.get(userId);
      if (knownSubject !== undefined && knownSubject !== subject) {
        throw new LegacyTransformError("a user has more than one Google subject");
      }
      const knownUser = userBySubject.get(subject);
      if (knownUser !== undefined && knownUser !== userId) {
        throw new LegacyTransformError("a Google subject belongs to more than one user");
      }
      subjectByUser.set(userId, subject);
      userBySubject.set(subject, userId);
    },
    linkClassroomTeacher(classroomId, teacherId, teacherName) {
      const known = teachers.get(classroomId);
      teachers.set(classroomId, {
        teacherId,
        teacherName: teacherName ?? (known?.teacherId === teacherId ? known.teacherName : null),
      });
    },
    userName: (userId) => names.get(userId) ?? null,
    userSchool: (userId) => schools.get(userId) ?? null,
    xpByUserActivity: new Map<string, number>(),
    hashPassword: options.hashPassword,
    reservedSchoolId: options.reservedSchoolId,
    registerUser(userId, name, schoolId) {
      this.mapId("users", userId);
      names.set(userId, name);
      schools.set(userId, schoolId);
    },
    teacherOf: (classroomId) => teachers.get(classroomId),
    recordXpLog(logId, userId, activityId, xp) {
      if (seenXpLogs.has(logId)) return;
      seenXpLogs.add(logId);
      const key = `${userId}|${activityId}`;
      this.xpByUserActivity.set(key, (this.xpByUserActivity.get(key) ?? 0) + xp);
    },
    passwordFor(userId, stored) {
      let pending = passwords.get(userId);
      if (!pending) {
        pending = transformPassword(stored, options.hashPassword);
        passwords.set(userId, pending);
      }
      return pending;
    },
    peekPassword: (userId) => passwords.get(userId),
    markCredentialAccount: (userId) => void credentialUsers.add(userId),
    hasCredentialAccount: (userId) => credentialUsers.has(userId),
    derivedUsernames: new Map<string, string>(),
    usedUsernames: new Set<string>(),
    takenUsernames: new Set<string>(),
    exclusions: new Map<string, number>(),
    recordExclusion(table) {
      this.exclusions.set(table, (this.exclusions.get(table) ?? 0) + 1);
    },
    missingLicenses: new Map<string, number>(),
    recordMissingLicense(legacyLicenseId) {
      this.missingLicenses.set(legacyLicenseId, (this.missingLicenses.get(legacyLicenseId) ?? 0) + 1);
    },
  };
}
