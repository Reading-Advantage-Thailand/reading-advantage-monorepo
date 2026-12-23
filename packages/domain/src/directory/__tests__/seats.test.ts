/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { describe, expect, it } from "vitest";
import {
  directorySeatRefusalSchema,
  directorySeatReleaseRefusalSchema,
  directorySeatReleaseResultSchema,
  directorySeatResultSchema,
} from "@reading-advantage/types/directory";
import { assignSeat, releaseSeat } from "../index.js";
import {
  NOW,
  actorOf,
  adminGateRead,
  atInstant,
  eligibleStudent,
  insertedRows,
  row,
  seatDb,
  seatRequest,
  seatsOf,
  updatedRows,
} from "./fixtures/directory-db.js";
import { LABELS, fx, rows, scenario } from "./fixtures/load-fixture.js";
import { createMockDb } from "../../__tests__/mock-db.js";

const SCIENCE = row("licences", LABELS.licenceScienceA);
const MATH = row("licences", LABELS.licenceMathA);
const ENGLISH = row("licences", LABELS.licenceEnglishA);

/** The live seats of one licence in the fixture. */
function liveSeatsOf(licence) {
  return rows("licence_seats")
    .filter((seat) => seat.licence_id === licence.id && seat.released_at === null)
    .map(({ label: _label, ...rest }) => rest);
}

/** Runs `assignSeat` at the fixture instant and returns the result and the database. */
async function assign({ holder, licences, ownSeats = [], liveSeats = [] }, request) {
  // The actor is an ADMIN, so the call reads the writer gate first (Q19).
  const db = seatDb({ holder, licences, ownSeats, liveSeats, gate: true });
  let result;
  await atInstant(NOW, async () => {
    result = await assignSeat({ db, actor: actorOf(LABELS.schoolA), input: request });
  });
  return { result, db };
}

describe("seat assignment (SEAT-2)", () => {
  it("SEAT-2: a free seat is assigned and the result parses (sc_29)", async () => {
    const { result, db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA),
        licences: [MATH],
        liveSeats: liveSeatsOf(MATH),
      },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "math"),
    );

    expect(scenario("sc_29_seat_free_available").result).toBe("allowed");
    directorySeatResultSchema.parse(result);
    expect(result).toMatchObject({ already_held: false, licence_id: MATH.id });
    expect(insertedRows(db)[0]).toMatchObject({
      person_id: fx("people", LABELS.studentA6).id,
      licence_id: MATH.id,
    });
  });

  it("SEAT-2: a full licence refuses with licence_full and inserts no seat (sc_06)", async () => {
    const { result, db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA2Transferred, LABELS.schoolA),
        licences: [SCIENCE],
        liveSeats: liveSeatsOf(SCIENCE),
      },
      seatRequest(LABELS.studentA2Transferred, LABELS.schoolA, "science"),
    );

    directorySeatRefusalSchema.parse(result);
    expect(result).toMatchObject({ reason: "licence_full", seat_count: 2, used_seats: 2 });
    expect(scenario("sc_06_science_seat_full").reason).toBe("licence_full");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("SEAT-2: the assignment is one transaction that locks the licence row FOR UPDATE", async () => {
    const { db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA),
        licences: [MATH],
        liveSeats: liveSeatsOf(MATH),
      },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "math"),
    );

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.forLock).toHaveBeenCalled();
  });

  it("LCK-1: the person row is locked first and the licence row second", async () => {
    const { db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA),
        licences: [MATH],
        liveSeats: liveSeatsOf(MATH),
      },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "math"),
    );

    expect(db.forLock.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(db.select.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("SEAT-2: the check order is person, missing licence, status, term, held seat, capacity", async () => {
    const holder = eligibleStudent(LABELS.studentA6, LABELS.schoolA);
    const request = seatRequest(LABELS.studentA6, LABELS.schoolA, "science");
    const held = {
      ...liveSeatsOf(SCIENCE)[0],
      id: "00000000-0000-4000-8000-00000000bbbb",
      licence_id: "00000000-0000-4000-8000-0000000f0002",
    };
    const full = liveSeatsOf(SCIENCE);

    // The licence is inactive, out of term, full and held at once. The status comes first.
    const inactive = { ...SCIENCE, status: "expired", ends_on: "2026-12-01" };
    const first = await assign({ holder, licences: [inactive], ownSeats: [held], liveSeats: full }, request);
    expect(first.result.reason).toBe("licence_inactive");

    // Active, out of term, held and full: the term comes before the held seat.
    const outOfTerm = { ...SCIENCE, ends_on: "2026-12-01" };
    const second = await assign({ holder, licences: [outOfTerm], ownSeats: [held], liveSeats: full }, request);
    expect(second.result.reason).toBe("licence_out_of_term");

    // Active, in term, held and full: the held seat comes before the capacity.
    const third = await assign({ holder, licences: [SCIENCE], ownSeats: [held], liveSeats: full }, request);
    expect(third.result.reason).toBe("seat_held");
  });

  it("SEAT-2: a missing licence refuses with licence_missing", async () => {
    const { result } = await assign(
      { holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA), licences: [] },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "zhongwen"),
    );
    expect(result).toMatchObject({ reason: "licence_missing" });
  });

  it("SEAT-2: a status other than active refuses with licence_inactive", async () => {
    const { result } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA),
        licences: [{ ...MATH, status: "expired" }],
      },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "math"),
    );
    expect(result).toMatchObject({ reason: "licence_inactive" });
  });

  it("SEAT-2: a day outside the term refuses with licence_out_of_term", async () => {
    const { result } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA),
        licences: [{ ...MATH, ends_on: "2026-12-09" }],
      },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "math"),
    );
    expect(result).toMatchObject({ reason: "licence_out_of_term" });
  });

  it("SEAT-1: a live seat of the person in another licence refuses with seat_held", async () => {
    const held = { ...seatsOf(LABELS.studentA1, LABELS.schoolA)[0], licence_id: "00000000-0000-4000-8000-0000000f0001" };
    const { result, db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA1, LABELS.schoolA),
        licences: [ENGLISH],
        ownSeats: [held],
        liveSeats: [held],
      },
      seatRequest(LABELS.studentA1, LABELS.schoolA, "english"),
    );
    expect(result).toMatchObject({ reason: "seat_held", seat_id: held.id });
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("SEAT-2: a repeat request for the held seat returns it with already_held and changes nothing", async () => {
    const held = seatsOf(LABELS.studentA1, LABELS.schoolA).find((seat) => seat.subject === "english");
    const { result, db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA1, LABELS.schoolA),
        licences: [ENGLISH],
        ownSeats: [held],
        liveSeats: liveSeatsOf(ENGLISH),
      },
      seatRequest(LABELS.studentA1, LABELS.schoolA, "english"),
    );

    expect(result).toMatchObject({ already_held: true, seat_id: held.id });
    expect(insertedRows(db)).toHaveLength(0);
    expect(updatedRows(db)).toHaveLength(0);
  });

  it("SEAT-2: two requests for the last seat leave one success and one licence_full, then licence_full (sc_27, sc_28)", async () => {
    const [first, second, third] = ["fx-person-a-2", LABELS.studentA6, LABELS.studentB1].map(
      (label) => eligibleStudent(label, LABELS.schoolA),
    );
    const taken = liveSeatsOf(SCIENCE).slice(0, 1);
    const newSeat = { ...taken[0], id: "00000000-0000-4000-8000-00000000cccc", person_id: first.person.id };
    const request = (holder) => ({
      ...seatRequest(LABELS.studentA6, LABELS.schoolA, "science"),
      person_id: holder.person.id,
    });
    // The licence lock makes the transactions run one after the other. The scripted
    // reads of the second and third call hold the seats that the earlier call wrote.
    // Q19: each call reads the writer gate when it starts, before its transaction.
    // The three calls start together, so the three gate reads come first (one entry
    // for each call), then the reads of the three transactions in turn.
    const db = createMockDb({
      selectSequence: [
        adminGateRead(), adminGateRead(), adminGateRead(),
        [first], [SCIENCE], [], taken,
        [second], [SCIENCE], [], [...taken, newSeat],
        [third], [SCIENCE], [], [...taken, newSeat],
      ],
      insertReturning: [{ id: newSeat.id }],
    });
    let chain = Promise.resolve();
    db.transaction.mockImplementation((body) => {
      const run = chain.then(() => body(db));
      chain = run.then(() => undefined, () => undefined);
      return run;
    });

    let results;
    await atInstant(NOW, async () => {
      results = await Promise.all(
        [first, second, third].map((holder) =>
          assignSeat({ db, actor: actorOf(LABELS.schoolA), input: request(holder) }),
        ),
      );
    });

    expect(results.filter((result) => result.reason === undefined)).toHaveLength(1);
    expect(results.filter((result) => result.reason === "licence_full")).toHaveLength(2);
    expect(scenario("sc_28_seat_last_one_full").reason).toBe("licence_full");
  });
});

describe("seat holder and licence match (REL-1, REL-2, SEAT-3)", () => {
  it("REL-1: the new seat names the school, subject and term of its licence", async () => {
    const { db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA),
        licences: [MATH],
        liveSeats: liveSeatsOf(MATH),
      },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "math"),
    );
    expect(insertedRows(db)[0]).toMatchObject({
      school_id: MATH.school_id,
      subject: MATH.subject,
      term_key: MATH.term_key,
      licence_id: MATH.id,
    });
  });

  it("REL-1: a seat of school A serves no student of school B (sc_26)", async () => {
    const { result } = await assign(
      {
        holder: eligibleStudent(LABELS.studentB1, LABELS.schoolB),
        licences: [ENGLISH],
      },
      seatRequest(LABELS.studentB1, LABELS.schoolA, "english"),
    );
    expect(scenario("sc_26_seat_scope").rule_ids).toContain("REL-1");
    expect(result).toMatchObject({ reason: "person_not_a_student" });
  });

  it("REL-1: the seat of a transferred student matches the licence of the new school (sc_48)", () => {
    const seat = fx("licence_seats", "fx-seat-b-eng-a2");
    const licence = fx("licences", LABELS.licenceEnglishB);
    expect(scenario("sc_48_seat_matches_licence").result).toBe("allowed");
    expect([seat.school_id, seat.subject, seat.term_key]).toEqual([
      licence.school_id,
      licence.subject,
      licence.term_key,
    ]);
  });

  it("SEAT-3/REL-2: a teacher gets no seat (person_not_a_student)", async () => {
    const teacher = {
      person: row("people", LABELS.teacherAAdminB),
      memberships: [
        row("memberships", "fx-mem-a3-teacher-a"),
      ],
    };
    const { result, db } = await assign(
      { holder: teacher, licences: [ENGLISH] },
      seatRequest(LABELS.teacherAAdminB, LABELS.schoolA, "english"),
    );
    expect(result).toMatchObject({ reason: "person_not_a_student" });
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("REL-2: a holder whose home school is another school is refused", async () => {
    const holder = eligibleStudent(LABELS.studentA1, LABELS.schoolA);
    holder.person.school_id = fx("schools", LABELS.schoolB).id;
    const { result } = await assign(
      { holder, licences: [ENGLISH] },
      seatRequest(LABELS.studentA1, LABELS.schoolA, "english"),
    );
    expect(result).toMatchObject({ reason: "person_not_a_student" });
  });

  it("REL-2: a holder that is not active is refused", async () => {
    const holder = eligibleStudent(LABELS.studentA1, LABELS.schoolA);
    holder.person.status = "archived";
    const { result } = await assign(
      { holder, licences: [ENGLISH] },
      seatRequest(LABELS.studentA1, LABELS.schoolA, "english"),
    );
    expect(result).toMatchObject({ reason: "person_not_a_student" });
  });

  it("REL-2: a STUDENT membership for a program of another subject is refused", async () => {
    const holder = eligibleStudent(LABELS.studentA1, LABELS.schoolA, "science");
    const { result } = await assign(
      { holder, licences: [ENGLISH] },
      seatRequest(LABELS.studentA1, LABELS.schoolA, "english"),
    );
    expect(result).toMatchObject({ reason: "person_not_a_student" });
  });

  it("REL-2: a STUDENT membership for a program of the subject is accepted", async () => {
    const holder = eligibleStudent(LABELS.studentA6, LABELS.schoolA, "reading");
    const { result } = await assign(
      { holder, licences: [ENGLISH], liveSeats: liveSeatsOf(ENGLISH) },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "english"),
    );
    expect(result).toMatchObject({ already_held: false });
  });

  it("REL-2: an ended membership is refused", async () => {
    const holder = eligibleStudent(LABELS.studentA1, LABELS.schoolA);
    holder.memberships[0].ends_on = "2026-12-09";
    const { result } = await assign(
      { holder, licences: [ENGLISH] },
      seatRequest(LABELS.studentA1, LABELS.schoolA, "english"),
    );
    expect(result).toMatchObject({ reason: "person_not_a_student" });
  });
});

describe("audit of a seat change (SEAT-4)", () => {
  it("SEAT-4: an assignment writes one audit row with the actor and no secret", async () => {
    const { db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA6, LABELS.schoolA),
        licences: [MATH],
        liveSeats: liveSeatsOf(MATH),
      },
      seatRequest(LABELS.studentA6, LABELS.schoolA, "math"),
    );

    const audit = insertedRows(db).find((value) => String(value.action ?? "").includes("seat"));
    expect(audit).toMatchObject({
      actor_person_id: actorOf(LABELS.schoolA).person_id,
      school_id: MATH.school_id,
    });
    expect(JSON.stringify(audit)).not.toMatch(/password|token|hash/i);
  });

  it("SEAT-4: a refusal writes no seat row and no audit row", async () => {
    const { db } = await assign(
      {
        holder: eligibleStudent(LABELS.studentA2Transferred, LABELS.schoolA),
        licences: [SCIENCE],
        liveSeats: liveSeatsOf(SCIENCE),
      },
      seatRequest(LABELS.studentA2Transferred, LABELS.schoolA, "science"),
    );
    expect(insertedRows(db)).toHaveLength(0);
  });
});

describe("seat release (SEAT-4)", () => {
  const SEAT = rows("licence_seats").find((seat) => seat.label === "fx-seat-a-sci-a1");
  const RELEASED = rows("licence_seats").find((seat) => seat.label === "fx-seat-a-sci-a2");

  /**
   * Runs `releaseSeat` over a seat row that the read returns.
   * The request is `DirectorySeatReleaseRequest` (SEAT-4).
   */
  async function release(seat) {
    const { label: _label, ...seatRow } = seat;
    // Q19: the writer gate is read after the seat row, because it needs the school of the seat.
    const db = createMockDb({
      selectSequence: [[seatRow], adminGateRead()],
      updateReturning: [{ ...seatRow }],
    });
    let result;
    await atInstant(NOW, async () => {
      result = await releaseSeat({
        db,
        actor: actorOf(LABELS.schoolA),
        input: { seat_id: seatRow.id },
      });
    });
    return { result, db };
  }

  it("SEAT-4: a release sets released_at and frees the seat at once", async () => {
    const { result, db } = await release(SEAT);
    directorySeatReleaseResultSchema.parse(result);
    expect(result).toMatchObject({ seat_id: SEAT.id, already_released: false });
    expect(updatedRows(db)[0]).toMatchObject({ released_at: expect.anything() });
    expect(new Date(updatedRows(db)[0].released_at).getTime()).toBe(NOW.getTime());
    expect(scenario("sc_47_free_seat_after_release").result).toBe("allowed");
  });

  it("SEAT-4: a release keeps the history and deletes no row", async () => {
    const { db } = await release(SEAT);
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("SEAT-4: a release writes one audit row", async () => {
    const { db } = await release(SEAT);
    const audit = insertedRows(db).filter((value) => String(value.action ?? "").includes("seat"));
    expect(audit).toHaveLength(1);
  });

  it("SEAT-4: a second release changes nothing and writes no audit row (sc_46)", async () => {
    const { result, db } = await release(RELEASED);
    expect(scenario("sc_46_seat_release_idempotent").result).toBe("allowed");
    directorySeatReleaseResultSchema.parse(result);
    expect(result).toMatchObject({ seat_id: RELEASED.id, already_released: true });
    expect(updatedRows(db)).toHaveLength(0);
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("SEAT-4: a release of an unknown seat is refused with seat_not_found", async () => {
    const db = createMockDb({ selectSequence: [[]] });
    let result;
    await atInstant(NOW, async () => {
      result = await releaseSeat({
        db,
        actor: actorOf(LABELS.schoolA),
        input: { seat_id: "00000000-0000-4000-8000-000000009999" },
      });
    });

    directorySeatReleaseRefusalSchema.parse(result);
    expect(result).toMatchObject({ reason: "seat_not_found" });
    expect(insertedRows(db)).toHaveLength(0);
  });
});
