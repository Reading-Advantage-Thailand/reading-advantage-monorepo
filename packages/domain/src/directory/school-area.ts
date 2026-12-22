import { and, eq } from "drizzle-orm";
import {
  directorySchoolAreaRequestSchema,
  type DirectorySchoolAreaDecision,
  type DirectorySchoolAreaRequest,
} from "@reading-advantage/types/directory";
import {
  directoryMemberships,
  directoryPeople,
  directorySchools,
} from "@reading-advantage/db/directory/schema";
import {
  bangkokDayOf,
  isMembershipLiveOn,
  requireSchoolScope,
  toMembershipRow,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/**
 * Decides whether a staff member opens the console school area of a school (ACC-8, DSH-6).
 *
 * The check reads the person, the school and the memberships of the person in
 * that school. It needs no licence and no seat, and it ignores the program key
 * of a staff row (Q21). `ADMIN` wins over `TEACHER` (MEM-5).
 * @param params The database handle `{ db }` and the school area request `{ input }`.
 * @returns The school area decision.
 */
export async function checkSchoolArea(params: {
  db: DirectoryDb;
  input: DirectorySchoolAreaRequest;
}): Promise<DirectorySchoolAreaDecision> {
  const input = directorySchoolAreaRequestSchema.parse(params.input);
  const schoolId = requireSchoolScope(directoryMemberships, input.school_id);
  const db = params.db as DirectoryDrizzle;
  const evaluatedAtMs = Date.parse(input.evaluated_at);
  const day = bangkokDayOf(input.evaluated_at);

  const people = (await db
    .select({ id: directoryPeople.id, status: directoryPeople.status })
    .from(directoryPeople)
    .where(eq(directoryPeople.id, input.person_id))
    .limit(1)) as DirectoryRow[];
  const schools = (await db
    .select({ id: directorySchools.id, status: directorySchools.status })
    .from(directorySchools)
    .where(eq(directorySchools.id, schoolId))
    .limit(1)) as DirectoryRow[];
  const memberships = (
    (await db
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
          eq(directoryMemberships.personId, input.person_id),
          eq(directoryMemberships.schoolId, schoolId),
        ),
      )) as DirectoryRow[]
  ).map(toMembershipRow);

  const person = people[0];
  const school = schools[0];
  let role: "TEACHER" | "ADMIN" | null = null;
  let reason: DirectorySchoolAreaDecision["reason"] = "allowed";

  if (!person || person.status !== "active") {
    reason = "person_inactive";
  } else if (!school || school.status !== "active") {
    reason = "school_inactive";
  } else {
    const liveStaff = memberships.filter(
      (row) => row.role !== "STUDENT" && isMembershipLiveOn(row, day, evaluatedAtMs),
    );
    if (liveStaff.some((row) => row.role === "ADMIN")) {
      role = "ADMIN";
    } else if (liveStaff.length > 0) {
      role = "TEACHER";
    } else if (
      memberships.some(
        (row) => row.revoked_at !== null && Date.parse(row.revoked_at) <= evaluatedAtMs,
      )
    ) {
      reason = "membership_revoked";
    } else if (memberships.some((row) => !isMembershipLiveOn(row, day, evaluatedAtMs))) {
      reason = "membership_ended";
    } else {
      reason = "membership_missing";
    }
  }

  return {
    allowed: role !== null && reason === "allowed",
    person_id: input.person_id,
    school_id: schoolId,
    role: reason === "allowed" ? role : null,
    reason,
    evaluated_at: input.evaluated_at,
  };
}
