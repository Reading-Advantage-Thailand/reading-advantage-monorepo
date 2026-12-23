import { and, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import {
  bangkokDaySchema,
  directoryUuidSchema,
  type DirectoryPersonSummary,
} from "@reading-advantage/types/directory";
import {
  directoryMemberships,
  directoryPeople,
} from "@reading-advantage/db/directory/schema";
import {
  isMembershipLiveOn,
  requireSchoolScope,
  toMembershipRow,
  toPersonSummary,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/**
 * Lists the persons with a live membership in one school on one Bangkok day (FR-14, F-18, PRV-8).
 *
 * The membership read and the people read both scope to `schoolId`. A person
 * whose home school is another school is listed when they hold a live
 * membership row in `schoolId` (F-18). The membership join keeps the school
 * predicate of the people read. Each person is listed once even with two live
 * memberships in the school (MEM-5). Each row holds only the five fields
 * of `DirectoryPersonSummary` and never a credential or status field.
 * @param params The database handle `{ db }`, the session `{ schoolId }` and the Bangkok `{ day }`.
 * @returns The person summaries of the school.
 */
export async function listSchoolPersons(params: {
  db: DirectoryDb;
  schoolId: string;
  day: string;
}): Promise<DirectoryPersonSummary[]> {
  const schoolId = requireSchoolScope(directoryMemberships, directoryUuidSchema.parse(params.schoolId));
  const day = bangkokDaySchema.parse(params.day);
  const db = params.db as DirectoryDrizzle;

  const membershipRows = (await db
    .select({
      id: directoryMemberships.id,
      person_id: directoryMemberships.personId,
      school_id: directoryMemberships.schoolId,
      program: directoryMemberships.program,
      role: directoryMemberships.role,
      starts_on: directoryMemberships.startsOn,
      ends_on: directoryMemberships.endsOn,
      revoked_at: directoryMemberships.revokedAt,
    })
    .from(directoryMemberships)
    .where(
      and(
        eq(directoryMemberships.schoolId, schoolId),
        lte(directoryMemberships.startsOn, day),
        or(isNull(directoryMemberships.endsOn), gte(directoryMemberships.endsOn, day)),
        isNull(directoryMemberships.revokedAt),
      ),
    )) as DirectoryRow[];

  const dayStartMs = Date.parse(`${day}T00:00:00+07:00`);
  const personIds = [
    ...new Set(
      membershipRows
        .map(toMembershipRow)
        .filter(
          (row) =>
            row.school_id === schoolId && isMembershipLiveOn(row, day, dayStartMs),
        )
        .map((row) => row.person_id),
    ),
  ];
  if (personIds.length === 0) return [];

  const people = (await db
    .select({
      id: directoryPeople.id,
      username: directoryPeople.username,
      display_username: directoryPeople.displayUsername,
      name: directoryPeople.name,
      school_id: directoryPeople.schoolId,
    })
    .from(directoryPeople)
    .innerJoin(
      directoryMemberships,
      and(
        eq(directoryMemberships.personId, directoryPeople.id),
        eq(directoryMemberships.schoolId, schoolId),
        lte(directoryMemberships.startsOn, day),
        or(isNull(directoryMemberships.endsOn), gte(directoryMemberships.endsOn, day)),
        isNull(directoryMemberships.revokedAt),
      ),
    )
    .where(inArray(directoryPeople.id, personIds))) as DirectoryRow[];

  const allowedIds = new Set(personIds);
  // FR-14: one row for each person. The join can repeat a person that holds
  // two live memberships in the school (MEM-5).
  const seen = new Set<string>();
  const unique: DirectoryRow[] = [];
  for (const row of people) {
    const id = String(row.id);
    if (!allowedIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    unique.push(row);
  }
  return unique.map(toPersonSummary);
}
