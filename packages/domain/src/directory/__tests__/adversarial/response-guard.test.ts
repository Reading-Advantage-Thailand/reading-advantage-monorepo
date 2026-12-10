import { describe, expect, it, vi } from "vitest";
import type { DB } from "@reading-advantage/db";
import { CollectStudentDayError, collectStudentDay, type StudentDayView } from "../../index.js";
import { SCHOOL_A, SCHOOL_B, SCHOOL_C } from "../fixtures/student-day-fixture.js";

const day = "2028-02-29";
const now = new Date("2028-03-02T01:00:00.000Z");
const sentinel = "PRIVATE-RESPONSE-SENTINEL";
const event = {
  person_id: "s1", events: 2, lessons: 0, items: 1, xp: 7,
  last_event_at: "2028-02-29T16:59:59.999Z",
};
const membership = { id: "s1", role: "STUDENT", school_id: SCHOOL_A };

/** Supplies raw adapter responses in query order without replacing the collector. */
function responses(...values: unknown[]) {
  const execute = vi.fn().mockRejectedValue(new Error("Unexpected additional query"));
  for (const value of values) execute.mockImplementationOnce(() => Promise.resolve(value));
  return { db: { execute } as unknown as DB, execute };
}

/** Supplies an independent valid membership view for an adapter response test. */
function testView(covered: string[] = [SCHOOL_A, SCHOOL_C]): StudentDayView {
  return {
    coveredSchools: vi.fn(async () => covered),
    membershipsOnDay: vi.fn(async () => new Map([["s1", { role: "STUDENT" as const, schoolId: SCHOOL_A }]])),
    termKey: vi.fn(async () => "none"),
  };
}

/** Checks that the invalid-response error has a fixed message and no response value. */
async function expectInvalidResponse(run: Promise<unknown>) {
  const error = await run.then(() => null, (failure: unknown) => failure);
  expect(error).toBeInstanceOf(CollectStudentDayError);
  expect(error).toMatchObject({ code: "query_response_invalid", message: "The collector run failed: query_response_invalid" });
  expect(`${String(error)} ${JSON.stringify(error)} ${(error as Error).stack}`).not.toContain(sentinel);
}

describe("Adversarial response guard", () => {
  it.each([
    ["undefined", undefined],
    ["null", null],
    ["string", sentinel],
    ["number", 37],
    ["non-array rows", { rows: sentinel }],
    ["promise of malformed response", Promise.resolve({ private: sentinel })],
  ])("rejects a %s envelope with a fixed error before consulting the view", async (_label, value) => {
    const { db, execute } = responses(value);
    const view = testView();
    await expectInvalidResponse(collectStudentDay({ db, day, now, view }));
    expect(execute).toHaveBeenCalledTimes(1);
    expect(view.membershipsOnDay).not.toHaveBeenCalled();
    expect(view.coveredSchools).not.toHaveBeenCalled();
  });

  it.each([
    ["array of non-objects", [sentinel, 37]],
    ["rows array containing null", { rows: [null] }],
  ])("rejects an events response with %s before consulting the view", async (_label, value) => {
    const { db, execute } = responses(value);
    const view = testView();
    const error = await collectStudentDay({ db, day, now, view }).then(() => null, (failure: unknown) => failure);
    expect(error).toBeInstanceOf(Error);
    expect(`${String(error)} ${JSON.stringify(error)} ${(error as Error).stack}`).not.toContain(sentinel);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(view.membershipsOnDay).not.toHaveBeenCalled();
    expect(view.coveredSchools).not.toHaveBeenCalled();
  });

  it("rejects a malformed envelope from the default membership query", async () => {
    const { db, execute } = responses({ rows: [event] }, { rows: sentinel });
    await expectInvalidResponse(collectStudentDay({ db, day, now }));
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("rejects a malformed envelope from the default coverage query after reading events", async () => {
    const { db, execute } = responses([event], [membership], { private: sentinel });
    await expectInvalidResponse(collectStudentDay({ db, day, now }));
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it("ADV-4: rejects non-object membership rows rather than reporting zero activity", async () => {
    const { db, execute } = responses([event], [37], [{ school_id: SCHOOL_A }]);
    await expect(collectStudentDay({ db, day, now })).rejects.toBeInstanceOf(Error);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["direct empty array", []],
    ["empty rows envelope with driver metadata", { rows: [], rowCount: 0, fields: [sentinel] }],
  ])("treats a %s as valid and covers only the schools from the view", async (_label, value) => {
    const { db, execute } = responses(value);
    const view = testView([SCHOOL_C, SCHOOL_A]);
    const run = await collectStudentDay({ db, day, now, view });
    expect(run).toEqual({ day, program: "primary", rows: [], rejected: 0, coverage: [
      { school_id: SCHOOL_A, program: "primary", day, last_run_at: now.toISOString(), rows_written: 0 },
      { school_id: SCHOOL_C, program: "primary", day, last_run_at: now.toISOString(), rows_written: 0 },
    ] });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(view.membershipsOnDay).not.toHaveBeenCalled();
    expect(view.termKey).not.toHaveBeenCalled();
    expect(view.coveredSchools).toHaveBeenCalledExactlyOnceWith(day);
  });

  it("awaits a valid promise and discards extra metadata in adapter envelopes", async () => {
    const { db, execute } = responses(
      Promise.resolve({ rows: [event], driverMetadata: sentinel }),
      { rows: [membership], rowCount: 1 },
      { rows: [{ school_id: SCHOOL_A }], fields: [sentinel] },
    );
    const run = await collectStudentDay({ db, day, now });
    expect(run.rows).toEqual([{
      school_id: SCHOOL_A, person_id: "s1", day, program: "primary", term_key: "none",
      events: 2, lessons_done: 0, items_read: 1, xp_earned: 7, last_event_at: event.last_event_at,
    }]);
    expect(run.coverage).toEqual([{ school_id: SCHOOL_A, program: "primary", day, last_run_at: now.toISOString(), rows_written: 1 }]);
    expect(run.rejected).toBe(0);
    expect(JSON.stringify(run)).not.toContain(sentinel);
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it("deduplicates non-adjacent school IDs and sorts coverage regardless of input order", async () => {
    const { db } = responses([event]);
    const view = testView([SCHOOL_C, SCHOOL_A, SCHOOL_B, SCHOOL_C, SCHOOL_A]);
    const run = await collectStudentDay({ db, day, now, view });
    expect(run.coverage.map(row => [row.school_id, row.rows_written])).toEqual([[SCHOOL_A, 1], [SCHOOL_B, 0], [SCHOOL_C, 0]]);
  });

  it("ADV-5: case variants of the same UUID must not produce two coverage keys", async () => {
    const { db } = responses([event]);
    const view = testView([SCHOOL_A.toUpperCase(), SCHOOL_A]);
    const run = await collectStudentDay({ db, day, now, view });
    // A PostgreSQL UUID key represents the same school in either case.
    expect(run.coverage.map(row => [row.school_id.toLowerCase(), row.rows_written])).toEqual([[SCHOOL_A, 1]]);
  });

  it("rejects a school ID padded with whitespace rather than inventing a second school", async () => {
    const { db } = responses([event]);
    await expect(collectStudentDay({ db, day, now, view: testView([SCHOOL_A, ` ${SCHOOL_A} `]) })).rejects.toBeInstanceOf(Error);
  });

  it.each([
    ["rows-shaped object", { rows: [SCHOOL_A] }],
    ["ADV-6: undefined", undefined],
    ["ADV-6: null", null],
  ])("rejects %s from the coverage view instead of silently dropping coverage", async (_label, value) => {
    const { db, execute } = responses([event]);
    const view = { ...testView(), coveredSchools: vi.fn(async () => value as unknown as string[]) };
    await expect(collectStudentDay({ db, day, now, view })).rejects.toBeInstanceOf(Error);
    expect(view.coveredSchools).toHaveBeenCalledExactlyOnceWith(day);
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
