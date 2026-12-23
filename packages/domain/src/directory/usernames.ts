import { and, eq, inArray, or, sql } from "drizzle-orm";
import {
  directoryUsernameClaimRequestSchema,
  type DirectoryActor,
  type DirectoryProgram,
  type DirectoryRole,
  type DirectoryUsernameClaimRefusal,
  type DirectoryUsernameClaimResult,
} from "@reading-advantage/types/directory";
import {
  directoryPeople,
  directoryProgramIdMap,
  directoryUsernameClaims,
} from "@reading-advantage/db/directory/schema";
import {
  assertLiveAdminWriter,
  insertAudit,
  insertValues,
  requireSchoolScope,
  updateValues,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/** The reserved username prefixes (USR-4). */
export const RESERVED_USERNAME_PREFIXES = ["staff-", "mirror-"] as const;

/** A claim row of `username_claims`. */
interface ClaimRow {
  canonical: string;
  program: DirectoryProgram;
  school_id: string;
  person_id: string | null;
  local_id: string | null;
  kind: "person" | "local";
  claimed_at: string;
}

/**
 * Maps one database or fixture claim row to `ClaimRow`.
 * @param row The raw claim row.
 * @returns The normalized claim row.
 */
function toClaimRow(row: DirectoryRow): ClaimRow {
  return {
    canonical: String(row.canonical),
    program: row.program as DirectoryProgram,
    school_id: String(row.school_id),
    person_id: row.person_id === null || row.person_id === undefined ? null : String(row.person_id),
    local_id: row.local_id === null || row.local_id === undefined ? null : String(row.local_id),
    kind: row.kind as "person" | "local",
    claimed_at: String(row.claimed_at),
  };
}

/**
 * Tests the staff e-mail shape of USR-7.
 * @param canonical The canonical username.
 * @returns True when the name is ASCII, holds one `@`, and has at most 254 characters.
 */
function isValidStaffAddress(canonical: string): boolean {
  if (canonical.length > 254) return false;
  if (!/^[\x21-\x7e]+$/.test(canonical)) return false;
  return canonical.split("@").length === 2;
}

/**
 * The owner of one claim or claim request (USR-1): a directory person, or the
 * program and local id of a `local` claim that the map does not pair.
 */
type ClaimOwner =
  | { kind: "person"; personId: string }
  | { kind: "local"; program: DirectoryProgram; localId: string };

/**
 * Tells whether two claim owners are the same owner (USR-1, USR-10).
 * Two `person` owners match by person id. Two `local` owners match by program
 * and local id. Owners of different kinds never match.
 * @param left One owner.
 * @param right The other owner.
 * @returns True when both owners are one owner.
 */
function sameOwner(left: ClaimOwner, right: ClaimOwner): boolean {
  if (left.kind === "person" && right.kind === "person") return left.personId === right.personId;
  if (left.kind === "local" && right.kind === "local") {
    return left.program === right.program && left.localId === right.localId;
  }
  return false;
}

/**
 * Reads the person id of an owner for an audit row (USR-2, PRV-5).
 * @param owner The owner of the other claim.
 * @returns The person id, or null when the owner is a local row of the program.
 */
function personIdOf(owner: ClaimOwner): string | null {
  return owner.kind === "person" ? owner.personId : null;
}

/**
 * Claims one canonical username in one program (FR-11, USR-1 to USR-10, LCK-1, PRV-5).
 *
 * The checks run in the order of USR-9. Inside one transaction, the writer
 * takes the transaction advisory claim lock before its first read, refuses a
 * name or e-mail held by another owner, converts the same owner's `local`
 * claim in place, and writes one audit row of ids only on a refusal.
 * The owner of a `local` claim is its program and local id, or the person
 * that the map pairs with that local id (USR-1). A repeat by the same owner
 * returns the canonical form and changes nothing (USR-1, USR-10).
 * @param params The database `{ db }`, the `{ actor }` and the claim request `{ input }`.
 * @returns The canonical form on success, or a refusal with its reason.
 * @throws {DirectoryPermissionError} When the actor is not `SYSTEM` or a live `ADMIN` of the school.
 */
export async function claimUsername(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectoryUsernameClaimResult | DirectoryUsernameClaimRefusal> {
  const input = directoryUsernameClaimRequestSchema.parse(params.input);
  const schoolId = requireSchoolScope(directoryUsernameClaims, input.school_id);
  const { actor } = params;
  const db = params.db as DirectoryDrizzle;
  await assertLiveAdminWriter(db, actor, schoolId);

  const canonical = input.username.normalize("NFKC").trim().toLowerCase();
  if (canonical.length === 0) return { reason: "username_empty", canonical: null };
  if (RESERVED_USERNAME_PREFIXES.some((prefix) => canonical.startsWith(prefix))) {
    return { reason: "reserved_prefix", canonical };
  }
  if (
    input.kind === "person" &&
    (input.role === "TEACHER" || input.role === "ADMIN") &&
    !isValidStaffAddress(canonical)
  ) {
    return { reason: "address_invalid", canonical };
  }
  if (input.program === "storytime") return { canonical };

  const emailKey = input.email?.normalize("NFKC").trim().toLowerCase() ?? null;

  return db.transaction(async (tx) => {
    await (tx.execute as (query: unknown) => Promise<unknown>)(
      sql`select pg_advisory_xact_lock(hashtextextended(${canonical}, 0))`,
    );

    const people = (await tx
      .select({
        id: directoryPeople.id,
        username: directoryPeople.username,
        email: directoryPeople.email,
      })
      .from(directoryPeople)
      .where(
        emailKey
          ? or(
              sql`lower(${directoryPeople.username}) = ${canonical}`,
              sql`lower(${directoryPeople.email}) = ${emailKey}`,
            )
          : sql`lower(${directoryPeople.username}) = ${canonical}`,
      )) as DirectoryRow[];

    const claims = ((await tx
      .select({
        canonical: directoryUsernameClaims.canonical,
        program: directoryUsernameClaims.program,
        school_id: directoryUsernameClaims.schoolId,
        person_id: directoryUsernameClaims.personId,
        local_id: directoryUsernameClaims.localId,
        kind: directoryUsernameClaims.kind,
        claimed_at: directoryUsernameClaims.claimedAt,
      })
      .from(directoryUsernameClaims)
      .where(eq(directoryUsernameClaims.canonical, canonical))) as DirectoryRow[]).map(toClaimRow);

    const localIds = claims
      .map((claim) => claim.local_id)
      .filter((id): id is string => id !== null);
    // USR-1, USR-10: the map names the person of a local id, so the one map
    // read also covers the local id of this request.
    const mapIds = [
      ...new Set([
        ...localIds,
        ...(input.kind === "local" && input.local_id !== null ? [input.local_id] : []),
      ]),
    ];
    const mapRows = (await tx
      .select({
        program: directoryProgramIdMap.program,
        local_id: directoryProgramIdMap.localId,
        directory_id: directoryProgramIdMap.directoryId,
      })
      .from(directoryProgramIdMap)
      .where(
        mapIds.length > 0
          ? and(
              eq(directoryProgramIdMap.kind, "person"),
              inArray(directoryProgramIdMap.localId, mapIds),
            )
          : sql`false`,
      )) as Array<{ program: DirectoryProgram; local_id: string; directory_id: string }>;

    /**
     * Resolves the owner of one claim row or of this claim request (USR-1).
     *
     * The owner of a `person` claim is the person. The owner of a `local`
     * claim is its program and local id, or the person that the map pairs
     * with that local id.
     * @param claim The kind, program, person id and local id of the row or the request.
     * @returns The owner of the claim.
     */
    function resolveOwner(claim: {
      kind: "person" | "local";
      program: DirectoryProgram;
      person_id: string | null;
      local_id: string | null;
    }): ClaimOwner {
      if (claim.kind === "person") {
        return { kind: "person", personId: claim.person_id ?? "" };
      }
      const localId = claim.local_id ?? "";
      const mapped = mapRows.find(
        (row) => row.program === claim.program && row.local_id === localId,
      )?.directory_id;
      return mapped === undefined
        ? { kind: "local", program: claim.program, localId }
        : { kind: "person", personId: mapped };
    }

    const requestOwner = resolveOwner(input);
    // The people rows block a name only for another owner (USR-1).
    const ownerPersonId = requestOwner.kind === "person" ? requestOwner.personId : null;

    const takenByName = people.find(
      (person) =>
        String(person.username).toLowerCase() === canonical &&
        String(person.id) !== ownerPersonId,
    );
    const takenClaim = claims.find(
      (claim) => !sameOwner(resolveOwner(claim), requestOwner),
    );
    const emailHolder = emailKey
      ? people.find(
          (person) =>
            person.email !== null &&
            String(person.email).toLowerCase() === emailKey &&
            String(person.id) !== ownerPersonId,
        )
      : undefined;

    const refusalReason: DirectoryUsernameClaimRefusal["reason"] | null = takenByName
      ? "username_taken"
      : takenClaim
        ? "username_taken"
        : emailHolder
          ? "email_in_use"
          : null;

    if (refusalReason) {
      const holderId = takenByName
        ? String(takenByName.id)
        : takenClaim
          ? personIdOf(resolveOwner(takenClaim))
          : emailHolder
            ? String(emailHolder.id)
            : null;
      await insertAudit(tx, {
        actor,
        action: "username_claim_refused",
        targetType: "person",
        targetId: holderId,
        schoolId,
        reason: refusalReason,
        metadata: {
          program: input.program,
          role: input.role as DirectoryRole,
          other_holder_person_id: holderId,
          other_program: takenClaim ? takenClaim.program : null,
        },
      });
      return { reason: refusalReason, canonical };
    }

    // One owner per claim row (USR-1): the claim of this program that this
    // owner already holds. A person claim converts its `local` row in place
    // (USR-10); a `local` claim of the same owner repeats and changes nothing.
    const ownClaim = claims.find(
      (claim) =>
        claim.program === input.program && sameOwner(resolveOwner(claim), requestOwner),
    );

    if (ownClaim?.kind === "local") {
      if (input.kind === "person") {
        await tx
          .update(directoryUsernameClaims)
          .set(
            updateValues(tx, directoryUsernameClaims, {
              person_id: input.person_id,
              kind: "person",
              local_id: null,
            }),
          )
          .where(
            and(
              eq(directoryUsernameClaims.canonical, canonical),
              eq(directoryUsernameClaims.program, input.program),
            ),
          );
      }
    } else if (!ownClaim) {
      await tx.insert(directoryUsernameClaims).values(
        insertValues(directoryUsernameClaims, {
          canonical,
          program: input.program,
          school_id: schoolId,
          person_id: input.kind === "person" ? input.person_id : null,
          local_id: input.kind === "local" ? input.local_id : null,
          kind: input.kind,
          claimed_at: new Date().toISOString(),
        }),
      );
    }

    return { canonical };
  });
}
