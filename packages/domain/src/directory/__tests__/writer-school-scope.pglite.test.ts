import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { DirectoryActor } from "@reading-advantage/types/directory";
import {
  directoryLicenceSeats,
  directoryMemberships,
  directoryPeople,
} from "@reading-advantage/db/directory/schema";
import { hashPassword } from "@reading-advantage/auth";
import { addMembership, removeMembership } from "../membership-writers.js";
import { assignSeat, releaseSeat } from "../seats.js";
import { claimUsername } from "../usernames.js";
import { transferPerson } from "../transfer.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  PGLITE_SCHOOL_B,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";
import {
  licenceOfSchool,
  seedDirectoryStaff,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 follow-up: the school gate of each writer.
 *
 * Archived spec Q19 (`spec.md:627`) and section 18.2: a school writer needs
 * `SYSTEM` or a live `ADMIN` of the school that it writes in; `transferPerson`
 * needs a live `ADMIN` of both schools. The tests run on PGlite so the
 * liveness of the `ADMIN` membership is a real read.
 *
 * Three more
 * refusal rows for each writer prove the three predicates of the gate that the
 * first rows did not reach. The membership of the target school has the role
 * `TEACHER`; it ended before the Bangkok day of the request; it starts after
 * that day. Each row runs the positive arm first.
 */

/** Builds a school actor. */
function schoolActor(
  personId: string,
  schoolId: string,
  role: "ADMIN" | "TEACHER" = "ADMIN",
): DirectoryActor {
  return { person_id: personId, staff_id: null, role, school_id: schoolId };
}

/** The outcome of one writer call: whether it threw and the error code. */
async function outcomeOf(call: Promise<unknown>) {
  return call.then(
    () => ({ threw: false, name: null, code: null }),
    (error: { name?: string; code?: string }) => ({
      threw: true,
      name: error?.name ?? null,
      code: error?.code ?? null,
    }),
  );
}

/** The outcome that every refused actor must give. */
const REFUSED = {
  threw: true,
  name: "DirectoryPermissionError",
  code: "actor_not_allowed",
};

/** The outcome that an allowed actor gives: the call returns. */
const RETURNED = { threw: false, name: null, code: null };

/**
 * The Bangkok day of the fixed instant `PGLITE_NOW` is 2026-12-10. The three
 * gate actors below are live ADMINs of school A, so a transfer from school A
 * reaches the gate of school B with them. Their membership of school B has one
 * defect each.
 */
const GATE_ACTORS = {
  /** ADMIN of school A; its only membership of school B has the role TEACHER. */
  teacherOnlyB: {
    id: "pg_gate_teacher_b",
    label: "a membership of the school with role TEACHER",
    memberships: [{ role: "TEACHER" as const, startsOn: "2026-01-05", endsOn: null }],
  },
  /** ADMIN of school A; its ADMIN membership of school B ended the day before the request. */
  endedAdminB: {
    id: "pg_gate_ended_b",
    label: "an ADMIN membership of the school that ended before the day",
    memberships: [{ role: "ADMIN" as const, startsOn: "2026-01-05", endsOn: "2026-12-09" }],
  },
  /** ADMIN of school A; its ADMIN membership of school B starts the day after the request. */
  futureAdminB: {
    id: "pg_gate_future_b",
    label: "an ADMIN membership of the school that starts after the day",
    memberships: [{ role: "ADMIN" as const, startsOn: "2026-12-11", endsOn: null }],
  },
} as const;

describe("school writers bind the actor to the school (Q19)", () => {
  let h: DirectoryPglite;
  let counter = 0;
  let licenceB: { id: string; seatCount: number };

  /** Inserts one student of school B with a live open membership. */
  async function freshStudent(schoolId: string, withMembership = true): Promise<string> {
    counter += 1;
    const id = `pg_r1_${counter}`;
    await h.db.insert(directoryPeople).values({
      id,
      username: `r1student${counter}`,
      displayUsername: `r1student${counter}`,
      name: `R1 ${counter}`,
      schoolId,
      status: "active",
    });
    if (withMembership) {
      await h.db.insert(directoryMemberships).values({
        personId: id,
        schoolId,
        program: null,
        role: "STUDENT",
        startsOn: "2026-05-04",
        endsOn: null,
      });
    }
    return id;
  }

  /** Inserts one student of school B with a live seat of the licence of school B. */
  async function freshSeat(): Promise<{ personId: string; seatId: string }> {
    const personId = await freshStudent(PGLITE_SCHOOL_B);
    const [seat] = await h.db
      .insert(directoryLicenceSeats)
      .values({
        schoolId: PGLITE_SCHOOL_B,
        licenceId: licenceB.id,
        personId,
        subject: "english",
        termKey: "2026-T2",
        assignedAt: new Date("2026-07-01T09:00:00+07:00"),
      })
      .returning({ id: directoryLicenceSeats.id });
    return { personId, seatId: seat.id };
  }

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(PGLITE_NOW);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, await hashPassword("correct-horse-battery"));
    await seedDirectoryStaff(h.db);
    licenceB = await licenceOfSchool(h.db, PGLITE_SCHOOL_B);
    for (const actor of Object.values(GATE_ACTORS)) {
      await h.db.insert(directoryPeople).values({
        id: actor.id,
        username: `${actor.id}@school-a.example`,
        displayUsername: `${actor.id}@school-a.example`,
        name: `Gate ${actor.id}`,
        email: `${actor.id}@school-a.example`,
        schoolId: PGLITE_SCHOOL_A,
        status: "active",
      });
      await h.db.insert(directoryMemberships).values({
        personId: actor.id,
        schoolId: PGLITE_SCHOOL_A,
        program: null,
        role: "ADMIN",
        startsOn: "2026-01-05",
        endsOn: null,
      });
      for (const membership of actor.memberships) {
        await h.db.insert(directoryMemberships).values({
          personId: actor.id,
          schoolId: PGLITE_SCHOOL_B,
          program: null,
          role: membership.role,
          startsOn: membership.startsOn,
          endsOn: membership.endsOn,
        });
      }
    }
  }, 120_000);

  afterAll(async () => {
    vi.useRealTimers();
    await h?.close();
  });

  /**
   * The five single-school writers. Each entry builds a fresh target in school B
   * and calls the writer as the given actor.
   */
  const SINGLE_SCHOOL_WRITERS: Array<{
    name: string;
    call: (ctx: { actor: DirectoryActor }) => Promise<unknown>;
  }> = [
    {
      name: "addMembership",
      call: async ({ actor }) => {
        const person = await freshStudent(PGLITE_SCHOOL_B, false);
        return addMembership({
          db: h.portDb,
          actor,
          input: {
            person_id: person,
            school_id: PGLITE_SCHOOL_B,
            program: "reading",
            role: "TEACHER",
            starts_on: "2026-12-01",
            ends_on: null,
          },
        });
      },
    },
    {
      name: "removeMembership",
      call: async ({ actor }) => {
        const person = await freshStudent(PGLITE_SCHOOL_B);
        const [membership] = await h.db
          .select({ id: directoryMemberships.id })
          .from(directoryMemberships)
          .where(eq(directoryMemberships.personId, person));
        return removeMembership({
          db: h.portDb,
          actor,
          input: { membership_id: membership.id, program: null, day: "2026-12-10", reason: null },
        });
      },
    },
    {
      name: "assignSeat",
      call: async ({ actor }) => {
        const person = await freshStudent(PGLITE_SCHOOL_B);
        return assignSeat({
          db: h.portDb,
          actor,
          input: {
            person_id: person,
            school_id: PGLITE_SCHOOL_B,
            subject: "english",
            term_key: "2026-T2",
          },
        });
      },
    },
    {
      name: "releaseSeat",
      call: async ({ actor }) => {
        const { seatId } = await freshSeat();
        return releaseSeat({
          db: h.portDb,
          actor,
          input: { seat_id: seatId, reason: null },
        });
      },
    },
    {
      name: "claimUsername",
      call: async ({ actor }) => {
        const person = await freshStudent(PGLITE_SCHOOL_B, false);
        counter += 1;
        return claimUsername({
          db: h.portDb,
          actor,
          input: {
            username: `claim${counter}@school-b.example`,
            kind: "person",
            role: "TEACHER",
            program: "reading",
            school_id: PGLITE_SCHOOL_B,
            person_id: person,
            local_id: null,
            email: null,
          },
        });
      },
    },
  ];

  for (const writer of SINGLE_SCHOOL_WRITERS) {
    describe(writer.name, () => {
      it("Q19: a live ADMIN of the school writes (positive arm of the refusals below)", async () => {
        const outcome = await outcomeOf(
          writer.call({ actor: schoolActor(STAFF_IDS.adminB, PGLITE_SCHOOL_B) }),
        );
        expect(outcome).toEqual(RETURNED);
      });

      it("Q19: an ADMIN of school A is refused in school B with actor_not_allowed", async () => {
        const positive = await outcomeOf(
          writer.call({ actor: schoolActor(STAFF_IDS.adminB, PGLITE_SCHOOL_B) }),
        );
        expect(positive).toEqual(RETURNED);
        const outcome = await outcomeOf(
          writer.call({ actor: schoolActor(STAFF_IDS.adminA, PGLITE_SCHOOL_A) }),
        );
        expect(outcome).toEqual(REFUSED);
      });

      it("Q19: an actor that names school B but holds no ADMIN membership of school B is refused", async () => {
        const outcome = await outcomeOf(
          writer.call({ actor: schoolActor(STAFF_IDS.adminA, PGLITE_SCHOOL_B) }),
        );
        expect(outcome).toEqual(REFUSED);
      });

      it("Q19: an ADMIN whose membership of the school is revoked is refused", async () => {
        const outcome = await outcomeOf(
          writer.call({ actor: schoolActor(STAFF_IDS.adminBRevoked, PGLITE_SCHOOL_B) }),
        );
        expect(outcome).toEqual(REFUSED);
      });

      for (const gateActor of Object.values(GATE_ACTORS)) {
        it(`Q19: an actor with role ADMIN whose only target-school membership is ${gateActor.label} is refused`, async () => {
          const positive = await outcomeOf(
            writer.call({ actor: schoolActor(STAFF_IDS.adminB, PGLITE_SCHOOL_B) }),
          );
          expect(positive).toEqual(RETURNED);
          const outcome = await outcomeOf(
            writer.call({ actor: schoolActor(gateActor.id, PGLITE_SCHOOL_B) }),
          );
          expect(outcome).toEqual(REFUSED);
        });
      }
    });
  }

  describe("transferPerson", () => {
    /** Calls `transferPerson` from school A to school B for a fresh student of school A. */
    async function transferAs(actor: DirectoryActor): Promise<unknown> {
      const person = await freshStudent(PGLITE_SCHOOL_A);
      return transferPerson({
        db: h.portDb,
        actor,
        input: {
          person_id: person,
          from_school_id: PGLITE_SCHOOL_A,
          to_school_id: PGLITE_SCHOOL_B,
          day: "2026-12-10",
          seats: [],
          reason: null,
        },
      });
    }

    it("Q19: a live ADMIN of both schools transfers (positive arm of the refusals below)", async () => {
      expect(
        await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminAB, PGLITE_SCHOOL_A))),
      ).toEqual(RETURNED);
    });

    it("Q19: an ADMIN of the old school only is refused", async () => {
      expect(
        await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminAB, PGLITE_SCHOOL_A))),
      ).toEqual(RETURNED);
      expect(
        await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminA, PGLITE_SCHOOL_A))),
      ).toEqual(REFUSED);
    });

    it("Q19: an ADMIN of the new school only is refused", async () => {
      expect(
        await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminAB, PGLITE_SCHOOL_A))),
      ).toEqual(RETURNED);
      expect(
        await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminB, PGLITE_SCHOOL_B))),
      ).toEqual(REFUSED);
    });

    it("Q19: an ADMIN of one school who names the other school but holds no live ADMIN membership there is refused", async () => {
      expect(
        await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminAB, PGLITE_SCHOOL_A))),
      ).toEqual(RETURNED);
      expect(
        await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminBRevoked, PGLITE_SCHOOL_B))),
      ).toEqual(REFUSED);
    });

    for (const gateActor of Object.values(GATE_ACTORS)) {
      it(`Q19: a live ADMIN of the old school whose only membership of the new school is ${gateActor.label} is refused`, async () => {
        expect(
          await outcomeOf(transferAs(schoolActor(STAFF_IDS.adminAB, PGLITE_SCHOOL_A))),
        ).toEqual(RETURNED);
        expect(
          await outcomeOf(transferAs(schoolActor(gateActor.id, PGLITE_SCHOOL_A))),
        ).toEqual(REFUSED);
      });
    }
  });
});
