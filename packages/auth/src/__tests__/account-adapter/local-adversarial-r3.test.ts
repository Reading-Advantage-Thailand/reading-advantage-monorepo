/* eslint-disable @typescript-eslint/no-explicit-any */
import { sessions } from "@reading-advantage/db/schema";
import { describe, expect, it } from "vitest";
import {
  AccountAdapterError,
  accountLiveSessionsRequestSchema,
  accountSessionCloseClassLoginRequestSchema,
  accountSessionCreateRequestSchema,
  accountSetSessionCookieRequestSchema,
} from "../../account-adapter/contracts.js";
import { CLASS_LOGIN_ID, NOW, SCHOOL_ID, makeLocalAdapter } from "./fixtures/make-adapter.js";

/**
 * Adversarial tests of mode local, Phase 2 (role measure-adversarial-testing).
 * The rows attack the shared date schema
 * (`accountIsoDateTimeSchema`: `datetime({ offset: true })` plus a `Date.parse` refine).
 *
 * Each case checks an account adapter requirement.
 * The cases sweep the offset set, the calendar, the fraction
 * and the cost of the schema, and they close the loop from `session.create` to the other
 * three date fields. The rows of the second block cover years before 0100.
 *
 * That behaviour was shown against a real Postgres engine (PGlite 0.x, the real `createSession`,
 * the real Drizzle 0.45.2 `sessions` table). These rows model that engine without it, so
 * the unit suite needs no database: the real `sessions.expiresAt` column maps the instant to
 * the driver text and maps the stored text back, and a small function prints that text the
 * way Postgres prints `timestamp` (checked in the audit with `select $1::timestamp::text`).
 *
 * Year 0000 is a related case and is not a row here. Two passing rows assert that
 * `session.create` keeps `0000-01-01T00:00:00Z` (local-adversarial-r2.test.ts "the first and
 * last years" and local-adversarial-r2-duel-b.test.ts "an instant of year 0000"). The double
 * keeps it, and Postgres refuses it ("date/time field value out of range"). A complete fix
 * has to decide about those two rows.
 */

const USER_ID = "user-1";
const USER = {
  id: USER_ID,
  username: "bluetiger47",
  name: "Student A1",
  role: "STUDENT",
  schoolId: SCHOOL_ID,
  xp: 0,
  level: 1,
  cefrLevel: "A1",
  email: "student@example.com",
  password: null,
};
const TOKEN_64 = "a".repeat(64);
const pad = (value: number, size: number) => String(value).padStart(size, "0");

/** The error that a call raises, or undefined when the call resolves. */
async function errorOf(call: () => unknown): Promise<any> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  return undefined;
}

/** The class name of an error, with the status of an adapter error. */
function errorClass(error: unknown): string {
  if (error === undefined) return "none";
  if (error instanceof AccountAdapterError) return `AccountAdapterError:${error.statusCode}:${error.code}`;
  return (error as Error)?.constructor?.name ?? typeof error;
}

/** Each of the four date fields, as a parse of its own request schema. True when the schema accepts the value. */
const FIELDS: Record<string, (value: unknown) => boolean> = {
  "setSessionCookie.expiresAt": (value) => accountSetSessionCookieRequestSchema.safeParse({ token: "t", expiresAt: value }).success,
  "session.create.expiresAt": (value) => accountSessionCreateRequestSchema.safeParse({ userId: USER_ID, expiresAt: value }).success,
  "session.closeClassLogin.now": (value) =>
    accountSessionCloseClassLoginRequestSchema.safeParse({ classLoginSessionId: CLASS_LOGIN_ID, now: value }).success,
  "session.liveForPeople.now": (value) => accountLiveSessionsRequestSchema.safeParse({ personIds: [USER_ID], now: value }).success,
};

/**
 * Prints the driver text the way Postgres prints a `timestamp` column.
 * Postgres prints `YYYY-MM-DD HH:MM:SS` with the fraction cut at its last nonzero digit.
 * @param driverText The text that the Drizzle column sends to Postgres.
 * @returns The text that Postgres stores and returns for that value.
 */
function postgresTimestampText(driverText: string): string {
  return driverText.replace("T", " ").replace(/Z$/, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

/**
 * Follows one instant through the real `sessions.expires_at` column of the schema.
 * @param instant The instant that `session.create` hands to the insert.
 * @returns The driver text, whether Postgres reads it, and the instant that Drizzle reads back.
 */
function columnRoundTrip(instant: Date) {
  const column: any = sessions.expiresAt;
  const driverText: string = column.mapToDriverValue(instant);
  // Postgres reads a four digit year of 0001 or more. Year 0000 and the `+010000` form of an expanded year are refused.
  const postgresReads = /^\d{4}-\d{2}-\d{2}T/.test(driverText) && !driverText.startsWith("0000-");
  const readBack: Date = postgresReads ? column.mapFromDriverValue(postgresTimestampText(driverText)) : new Date(Number.NaN);
  return { driverText, postgresReads, readBack };
}

/** The verdict on one instant that the insert received: faithful, or the way that it is not. */
function verdictOf(instant: Date): string {
  const { driverText, postgresReads, readBack } = columnRoundTrip(instant);
  if (!postgresReads) return `Postgres refuses the text ${driverText}`;
  if (Number.isNaN(readBack.getTime())) return `reads back as an invalid date from the text for ${instant.toISOString()}`;
  return readBack.getTime() === instant.getTime() ? "faithful" : `${instant.toISOString()} reads back as ${readBack.toISOString()}`;
}

/** What `session.create` did with one `expiresAt`: refused with 400 before any write, or the verdict on the inserted instant. */
async function createOutcome(expiresAt: string): Promise<string> {
  const made = makeLocalAdapter({ users: [USER], sessions: [] });
  const error = await errorOf(() => made.adapter.session.create({ userId: USER_ID, expiresAt, executor: made.local.db }));
  const writes = made.local.allWrites();
  if (error instanceof AccountAdapterError && error.statusCode === 400 && error.code === "INVALID_REQUEST") {
    return writes.length === 0 ? "refused" : `refused after ${writes.length} write(s)`;
  }
  if (error !== undefined) return `raw ${errorClass(error)}`;
  const insert = writes.find((write) => write.op === "insert" && write.table === "sessions");
  return insert ? verdictOf(insert.values?.expiresAt) : "no insert";
}

describe("the shared date schema (guards)", () => {
  /** Sweeps every `[+-]HH:MM` and `[+-]HHMM` offset, HH and MM from 00 to 99. */
  function* offsets(colons: string[]): Generator<{ text: string; hours: number; minutes: number; sign: 1 | -1 }> {
    for (const sign of [1, -1] as const) {
      for (let hours = 0; hours <= 99; hours++) {
        for (let minutes = 0; minutes <= 99; minutes++) {
          for (const colon of colons) {
            yield { text: `${sign === 1 ? "+" : "-"}${pad(hours, 2)}${colon}${pad(minutes, 2)}`, hours, minutes, sign };
          }
        }
      }
    }
  }

  it("SES-13: the offsets that setSessionCookie accepts are exactly hours 00-23 and minutes 00-59 with and without a colon, and each one is the instant of the local time minus the offset", () => {
    const local = "2026-12-10T10:00:00";
    const localMs = Date.UTC(2026, 11, 10, 10, 0, 0);
    const wrongSet: string[] = [];
    const wrongInstant: string[] = [];
    let accepted = 0;
    for (const { text, hours, minutes, sign } of offsets([":", ""])) {
      const isAccepted = FIELDS["setSessionCookie.expiresAt"](`${local}${text}`);
      if (isAccepted !== (hours <= 23 && minutes <= 59)) wrongSet.push(text);
      if (!isAccepted) continue;
      accepted += 1;
      if (Date.parse(`${local}${text}`) !== localMs - sign * (hours * 60 + minutes) * 60000) wrongInstant.push(text);
    }

    // 2 signs x 24 hours x 60 minutes x 2 forms. A schema without the refine accepts +24:00 and more.
    expect(accepted).toBe(5760);
    expect({ wrongSet, wrongInstant }).toEqual({ wrongSet: [], wrongInstant: [] });
  }, 60_000);

  it("SES-13: all four date fields accept and refuse the same offsets", () => {
    const disagree: string[] = [];
    for (const { text, hours, minutes } of offsets([":"])) {
      const value = `2026-12-10T10:00:00${text}`;
      const expected = hours <= 23 && minutes <= 59;
      for (const [field, accepts] of Object.entries(FIELDS)) {
        if (accepts(value) !== expected) disagree.push(`${field} <- ${text}`);
      }
    }

    expect(disagree).toEqual([]);
  }, 60_000);

  it("SES-13: for every year 0000 to 9999 the schema never accepts a day that the month lacks, accepts 29 February only in a leap year from year 0100 on, and each accepted date is the date that Date reads", () => {
    const isLeap = (year: number) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const accepts = FIELDS["setSessionCookie.expiresAt"];
    const wrong: string[] = [];
    const rolled: string[] = [];
    // `real` is true for a date of the calendar. A real date must be accepted from year 0100 on. Before it a fix may refuse the year.
    const check = (year: number, month: number, day: number, real: boolean) => {
      const date = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
      const value = `${date}T12:00:00Z`;
      const isAccepted = accepts(value);
      if (isAccepted && !real) wrong.push(`${date} accepted`);
      if (!isAccepted && real && year >= 100) wrong.push(`${date} refused`);
      if (isAccepted && new Date(value).toISOString().slice(0, 10) !== date) rolled.push(date);
    };
    for (let year = 0; year <= 9999; year++) {
      check(year, 2, 28, true);
      check(year, 2, 29, isLeap(year));
      check(year, 2, 30, false);
      check(year, 2, 31, false);
      for (const month of [4, 6, 9, 11]) {
        check(year, month, 30, true);
        check(year, month, 31, false);
      }
      for (const month of [1, 3, 5, 7, 8, 10, 12]) check(year, month, 31, true);
      check(year, 0, 10, false);
      check(year, 13, 10, false);
      check(year, 1, 0, false);
    }

    expect({ wrong, rolled }).toEqual({ wrong: [], rolled: [] });
  }, 60_000);

  it("SES-13: a fraction of 1 to 40 digits is accepted and cut at the millisecond, and the zero fraction forms agree", () => {
    const accepts = FIELDS["setSessionCookie.expiresAt"];
    const wrong: string[] = [];
    for (let digits = 1; digits <= 40; digits++) {
      for (const fill of ["9", "5", "0", "1"]) {
        const value = `2026-12-10T10:00:00.${fill.repeat(digits)}Z`;
        const cut = `2026-12-10T10:00:00.${fill.repeat(Math.min(digits, 3)).padEnd(3, "0")}Z`;
        if (!accepts(value) || Date.parse(value) !== Date.parse(cut)) wrong.push(value);
      }
    }

    expect(wrong).toEqual([]);
    expect(Date.parse("2026-12-10T10:00:00.9999999999Z")).toBe(Date.parse("2026-12-10T10:00:00.999Z"));
  });

  it("SES-13: the schema answers a very long fraction, a very long junk string and unbalanced parentheses in linear time, and refuses the junk", () => {
    const accepts = FIELDS["setSessionCookie.expiresAt"];
    const size = 5_000_000;
    const forms: Array<[string, string, boolean]> = [
      ["valid fraction", `2026-12-10T10:00:00.${"1".repeat(size)}Z`, true],
      ["fraction then x", `2026-12-10T10:00:00.${"1".repeat(size)}x`, false],
      ["parentheses", "(".repeat(size), false],
      ["words", "a ".repeat(size / 2), false],
      ["spaces then date", `${" ".repeat(size)}2026-12-10T10:00:00Z`, false],
      ["offset junk", `2026-12-10T10:00:00${"+1".repeat(size / 2)}`, false],
    ];
    const outcome: Record<string, unknown> = {};
    const slow: string[] = [];
    for (const [name, value, expected] of forms) {
      const start = performance.now();
      const isAccepted = accepts(value);
      if (performance.now() - start > 3000) slow.push(name);
      outcome[name] = isAccepted === expected;
    }

    // The budget is far above the 10 to 50 ms that the audit measured: a quadratic form would fail it.
    expect(slow).toEqual([]);
    expect(outcome).toEqual(Object.fromEntries(forms.map(([name]) => [name, true])));
  });

  it("SES-13: the instant that session.create returns for an ordinary expiresAt is a valid input of setSessionCookie and liveForPeople", async () => {
    const instants = ["2030-01-01T00:00:00Z", "2026-12-10T10:00:00+14:00", "2026-12-10T10:00:00-12:00", "2030-06-15T12:34:56.789Z"];
    const outcome: Record<string, unknown> = {};
    for (const instant of instants) {
      const made = makeLocalAdapter({ users: [USER], sessions: [] });
      const created = await made.adapter.session.create({ userId: USER_ID, expiresAt: instant, executor: made.local.db });
      const cookie = await errorOf(() => made.adapter.setSessionCookie({ token: TOKEN_64, expiresAt: created.expiresAt }));
      const live = await errorOf(() => made.adapter.session.liveForPeople({ personIds: [USER_ID], now: created.expiresAt, executor: made.local.db }));
      outcome[instant] = { returned: created.expiresAt === new Date(instant).toISOString(), cookie: errorClass(cookie), live: errorClass(live) };
    }

    expect(outcome).toEqual(Object.fromEntries(instants.map((instant) => [instant, { returned: true, cookie: "none", live: "none" }])));
  });

  it("SES-13: the model of the column calls a stored instant faithful for a year from 0100 on, and unfaithful for a year before 0100 (the control of the date rows)", () => {
    const faithful = ["0100-01-01T00:00:00.000Z", "0999-06-15T12:34:56.789Z", "1970-01-01T00:00:00.000Z", "2026-12-10T10:00:00.250Z", "9999-12-31T23:59:59.999Z"];
    const unfaithful = ["0049-06-15T12:34:56.000Z", "0001-01-01T00:00:00.000Z"];

    expect(faithful.map((iso) => verdictOf(new Date(iso)))).toEqual(faithful.map(() => "faithful"));
    expect(unfaithful.map((iso) => verdictOf(new Date(iso)) !== "faithful")).toEqual([true, true]);
    // The driver text and the Postgres print are the forms that the PGlite audit probe returned.
    expect(columnRoundTrip(new Date("2026-12-10T10:00:00.250Z")).driverText).toBe("2026-12-10T10:00:00.250Z");
    expect(postgresTimestampText("2026-12-10T10:00:00.250Z")).toBe("2026-12-10 10:00:00.25");
    expect(postgresTimestampText("0001-01-01T00:00:00.000Z")).toBe("0001-01-01 00:00:00");
  });
});

describe("an instant that the sessions table cannot carry", () => {
  const controls = ["2026-12-10T10:00:00Z", "2026-12-10T10:00:00.250+07:00", "2030-06-15T12:34:56Z"];

  it("session.create with an expiresAt in the years 0001 to 0099 refuses it with 400 before any write, or the sessions column reads the same instant back", async () => {
    const years = Array.from({ length: 99 }, (_, index) => index + 1);
    const outcome: Record<string, string> = {};
    for (const year of years) {
      const value = `${pad(year, 4)}-06-15T12:34:56Z`;
      outcome[value] = await createOutcome(value);
    }
    for (const value of ["0001-01-01T00:00:00Z", "0099-12-31T23:59:59.999Z"]) outcome[value] = await createOutcome(value);
    const controlOutcome: Record<string, string> = {};
    for (const value of controls) controlOutcome[value] = await createOutcome(value);

    // Positive arm: ordinary instants pass through the same path and read back unchanged.
    expect(controlOutcome).toEqual(Object.fromEntries(controls.map((value) => [value, "faithful"])));
    // Before the fix each of the 99 years is accepted and reads back as another year or as an invalid date (the audit PGlite run shows the same).
    const wrong = Object.entries(outcome).filter(([, verdict]) => verdict !== "refused" && verdict !== "faithful");
    const readsBackLater = wrong.filter(([, verdict]) => Date.parse(verdict.split("reads back as ")[1] ?? "") > NOW.getTime());
    expect({
      wrongYears: wrong.length,
      invalidDateAfterWrite: wrong.filter(([, verdict]) => verdict.includes("invalid date")).map(([value]) => value.slice(0, 4)),
      expiredInstantReadsBackAfterNow: readsBackLater.map(([value, verdict]) => `${value.slice(0, 4)} -> ${verdict.split("reads back as ")[1].slice(0, 4)}`),
      first: wrong.slice(0, 2),
    }).toEqual({ wrongYears: 0, invalidDateAfterWrite: [], expiredInstantReadsBackAfterNow: [], first: [] });
  });

  it("session.create with an expiresAt that an offset moves out of the years 0001 to 9999 refuses it with 400 before any write, or hands Postgres a text that it reads", async () => {
    const spill = [
      "9999-12-31T23:59:59-23:59",
      "9999-12-31T23:59:59.999-00:01",
      "9999-12-31T23:59:59-0001",
      "0001-01-01T00:00:00+00:01",
      "0001-01-01T00:00:00+23:59",
      "0001-01-01T00:00:00.000+0001",
    ];
    const outcome: Record<string, string> = {};
    for (const value of spill) outcome[value] = await createOutcome(value);
    const offsetControls = ["2026-12-10T10:00:00+14:00", "2026-12-10T10:00:00-12:00", "2026-12-10T10:00:00+23:59", "2026-12-10T10:00:00-23:59"];
    const controlOutcome: Record<string, string> = {};
    for (const value of offsetControls) controlOutcome[value] = await createOutcome(value);

    // Positive arm: an offset that keeps the instant far from the edges is carried, up to the largest offset.
    expect(controlOutcome).toEqual(Object.fromEntries(offsetControls.map((value) => [value, "faithful"])));
    // Before the fix each form is accepted. Its instant has the year 10000 or the year 0000, and Postgres refuses the driver text.
    expect(Object.fromEntries(Object.entries(outcome).filter(([, verdict]) => verdict !== "refused" && verdict !== "faithful"))).toEqual({});
  });
});
