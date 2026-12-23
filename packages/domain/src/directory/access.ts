import { eq, sql } from "drizzle-orm";
import {
  directoryAccessRequestSchema,
  type DirectoryAccessDecision,
  type DirectoryAccessRequest,
} from "@reading-advantage/types/directory";
import {
  directoryLicences,
  directoryLicenceSeats,
  directoryMemberships,
  directoryPeople,
  directorySchools,
} from "@reading-advantage/db/directory/schema";
import {
  deriveAccessDecision,
  requireSchoolScope,
  toLicenceRow,
  toMembershipRow,
  toSeatRow,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/** The columns of the person in the access read. */
const personProjection = {
  id: directoryPeople.id,
  status: directoryPeople.status,
  school_id: directoryPeople.schoolId,
};

/** The columns of the school in the access read. */
const schoolProjection = {
  id: directorySchools.id,
  status: directorySchools.status,
};

/**
 * Decides one access request in one directory read (FR-8, ACC-1 to ACC-9).
 *
 * The school scope comes from `input.school_id` (the active school of the
 * session), never from a request parameter. Every FLAT table subquery filters
 * by that school scope (T-1, T-4). A person outside the school denies with
 * `membership_missing` (T-2).
 * @param params The database handle `{ db }` and the access request `{ input }`.
 * @returns The access decision.
 */
export async function checkAccess(params: {
  db: DirectoryDb;
  input: DirectoryAccessRequest;
}): Promise<DirectoryAccessDecision> {
  const input = directoryAccessRequestSchema.parse(params.input);
  const emptyView = { person: null, school: null, memberships: [], licences: [], seats: [] };
  if (input.school_id === null) return deriveAccessDecision(emptyView, input);

  const schoolId = requireSchoolScope(directoryPeople, input.school_id);
  const membershipsSql = sql<DirectoryRow[]>`coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id,
      'person_id', m.person_id,
      'school_id', m.school_id,
      'program', m.program,
      'role', m.role,
      'starts_on', m.starts_on,
      'ends_on', m.ends_on,
      'revoked_at', m.revoked_at
    ))
    from ${directoryMemberships} m
    where m.person_id = ${input.person_id} and m.school_id = ${schoolId}
  ), '[]'::jsonb)`;
  const licencesSql = sql<DirectoryRow[]>`coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id,
      'school_id', l.school_id,
      'subject', l.subject,
      'term_key', l.term_key,
      'seat_count', l.seat_count,
      'starts_on', l.starts_on,
      'ends_on', l.ends_on,
      'status', l.status
    ))
    from ${directoryLicences} l
    where l.school_id = ${schoolId}
  ), '[]'::jsonb)`;
  const seatsSql = sql<DirectoryRow[]>`coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id,
      'school_id', s.school_id,
      'licence_id', s.licence_id,
      'person_id', s.person_id,
      'subject', s.subject,
      'term_key', s.term_key,
      'assigned_at', s.assigned_at,
      'released_at', s.released_at
    ))
    from ${directoryLicenceSeats} s
    where s.person_id = ${input.person_id} and s.school_id = ${schoolId}
  ), '[]'::jsonb)`;

  const db = params.db as DirectoryDrizzle;
  const rows = (await db
    .select({
      person: personProjection,
      school: schoolProjection,
      memberships: membershipsSql,
      licences: licencesSql,
      seats: seatsSql,
    })
    .from(directorySchools)
    // ACC-2: a staff member may hold a live membership in a school that is
    // not its home school, so the person join never filters by the home
    // school. The membership subquery carries the session school scope.
    .leftJoin(directoryPeople, eq(directoryPeople.id, input.person_id))
    .where(eq(directorySchools.id, schoolId))
    .limit(1)) as Array<{
    person: DirectoryRow | null;
    school: DirectoryRow | null;
    memberships: DirectoryRow[];
    licences: DirectoryRow[];
    seats: DirectoryRow[];
  }>;

  const found = rows[0];
  if (!found) return deriveAccessDecision(emptyView, input);
  return deriveAccessDecision(
    {
      person: found.person,
      school: found.school,
      memberships: (found.memberships ?? []).map(toMembershipRow),
      licences: (found.licences ?? []).map(toLicenceRow),
      seats: (found.seats ?? []).map(toSeatRow),
    },
    input,
  );
}
