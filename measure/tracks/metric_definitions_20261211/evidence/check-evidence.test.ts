/**
 * Red tests for the evidence checker (`check-evidence.ts`) of track
 * `metric_definitions_20261211`, section 9 step 8 and task 3.1.
 *
 * Each test writes one temporary evidence file, runs the checker through `tsx` as a
 * child process, and asserts the exit status and the first output line. The temporary
 * files are deleted when the file finishes.
 *
 * Run: tsx --test measure/tracks/metric_definitions_20261211/evidence/check-evidence.test.ts
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import assert from "node:assert/strict";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "..", "..", "..", "..");
const CHECKER = join(HERE, "check-evidence.ts");
const TSX = join(REPO_ROOT, "node_modules", ".bin", "tsx");
const REAL_EQUAL = join(HERE, "equality-2026-09-14.md");
const REAL_ERROR = join(HERE, "equality-2026-12-11.md");

const TMP = mkdtempSync(join(tmpdir(), "check-evidence-test-"));

after(() => {
  rmSync(TMP, { recursive: true, force: true });
});

type Compared = { collector: number; primary: number; diff: number };

type School = {
  label: string;
  events: Compared;
  lessons: Compared;
  items: Compared;
  xp: Compared;
  active: Compared;
  primary_total_students: number;
  week_active_collector: number;
  week_active_primary: number;
};

type ErrorBlock = { error_class: string; error_code: string; step: number };

type Evidence = {
  day: string;
  run_date: string;
  collector_commit: string;
  verdict: string;
  stop_reason: string;
  schools: School[];
  identity_ok: boolean;
  rejected: number;
  rejected_reference: number;
  negative_xp_rows: number;
  elapsed_ms: number;
  error?: ErrorBlock;
};

type Run = {
  status: number | null;
  firstLine: string;
  stdout: string;
  stderr: string;
};

/**
 * Runs the checker on one evidence file.
 * @param file Absolute path of the evidence file.
 * @returns The exit status and the output lines.
 */
function runChecker(file: string): Run {
  const result = spawnSync(TSX, [CHECKER, file], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    timeout: 30_000,
  });
  if (result.error) throw result.error;
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  const text = stdout.trim() !== "" ? stdout : stderr;
  const firstLine = text.split("\n")[0] ?? "";
  return { status: result.status, firstLine, stdout, stderr };
}

/**
 * Writes one markdown evidence file in the temporary folder.
 * @param id The test id, used in the file name.
 * @param content The whole file text.
 * @returns The absolute path of the file.
 */
function writeEvidence(id: string, content: string): string {
  const path = join(TMP, `${id}.md`);
  writeFileSync(path, content, "utf8");
  return path;
}

/**
 * Renders one title line and one fenced json block.
 * @param doc The evidence object.
 * @returns The whole markdown file text.
 */
function fenced(doc: unknown): string {
  return `# Production equality evidence (test fixture)\n\n\`\`\`json\n${JSON.stringify(doc, null, 2)}\n\`\`\`\n`;
}

/**
 * Builds one compared triple.
 * @param collector The collector number.
 * @param primary The Primary number.
 * @param diff The claimed difference. Defaults to collector minus primary.
 * @returns The compared object.
 */
function compared(collector: number, primary: number, diff = collector - primary): Compared {
  return { collector, primary, diff };
}

/**
 * Builds one valid school block.
 * @param label The school label.
 * @returns The school block.
 */
function school(label = "S1"): School {
  return {
    label,
    events: compared(355, 355),
    lessons: compared(0, 0),
    items: compared(46, 46),
    xp: compared(677, 677),
    active: compared(17, 17),
    primary_total_students: 218,
    week_active_collector: 25,
    week_active_primary: 25,
  };
}

/**
 * Builds one valid EQUAL evidence object.
 * @returns The evidence object.
 */
function equalDoc(): Evidence {
  return {
    day: "2026-09-14",
    run_date: "2026-12-11",
    collector_commit: "deff7d9e6d7f74158707380ac7d656b254bdd967",
    verdict: "EQUAL",
    stop_reason: "none",
    schools: [school()],
    identity_ok: true,
    rejected: 0,
    rejected_reference: 0,
    negative_xp_rows: 0,
    elapsed_ms: 2033,
  };
}

/**
 * Builds one valid ERROR evidence object.
 * @returns The evidence object.
 */
function errorDoc(): Evidence {
  return {
    day: "2026-12-11",
    run_date: "2026-12-11",
    collector_commit: "deff7d9e6d7f74158707380ac7d656b254bdd967",
    verdict: "ERROR",
    stop_reason: "no_day",
    schools: [],
    identity_ok: false,
    rejected: 0,
    rejected_reference: 0,
    negative_xp_rows: 0,
    elapsed_ms: 0,
    error: { error_class: "unexpected_error", error_code: "unknown", step: 1 },
  };
}

/**
 * Builds one valid MISMATCH evidence object with a nonzero events diff.
 * @returns The evidence object.
 */
function mismatchDoc(): Evidence {
  const doc = equalDoc();
  doc.verdict = "MISMATCH";
  doc.stop_reason = "mismatch";
  doc.schools = [school()];
  doc.schools[0]!.events = compared(355, 354);
  return doc;
}

/**
 * Casts a value to a mutable record so a test can add or delete one key.
 * @param value The value to cast.
 * @returns The same value as a record.
 */
function record(value: unknown): Record<string, unknown> {
  return value as Record<string, unknown>;
}

/**
 * Checks that the checker rejects a file with exit 1.
 * @param id The test id.
 * @param content The whole evidence file.
 * @param expectedFirstLine A pattern that the first output line must match.
 */
function assertRejected(id: string, content: string, expectedFirstLine: RegExp): void {
  const run = runChecker(writeEvidence(id, content));
  assert.equal(run.status, 1, `${id}: expected exit 1, got ${String(run.status)}; first line: ${run.firstLine}`);
  assert.match(run.firstLine, expectedFirstLine, `${id}: first line was: ${run.firstLine}`);
}

/**
 * Checks that the checker accepts a file with exit 0 and this exact first line.
 * @param id The test id.
 * @param content The whole evidence file.
 * @param expectedFirstLine The exact OK line.
 */
function assertAccepted(id: string, content: string, expectedFirstLine: string): void {
  const run = runChecker(writeEvidence(id, content));
  assert.equal(run.status, 0, `${id}: expected exit 0, got ${String(run.status)}; first line: ${run.firstLine}`);
  assert.equal(run.firstLine, expectedFirstLine, `${id}: first line was: ${run.firstLine}`);
}

// CK-1: the real EQUAL evidence file passes.
test("CK-1 the real EQUAL evidence file passes (exit 0)", () => {
  const run = runChecker(REAL_EQUAL);
  assert.equal(run.status, 0, `expected exit 0; first line: ${run.firstLine}`);
  assert.equal(run.firstLine, "OK verdict=EQUAL stop_reason=none schools=1");
});

// CK-2: the real ERROR no_day evidence file passes.
test("CK-2 the real ERROR no_day evidence file passes (exit 0)", () => {
  const run = runChecker(REAL_ERROR);
  assert.equal(run.status, 0, `expected exit 0; first line: ${run.firstLine}`);
  assert.equal(run.firstLine, "OK verdict=ERROR stop_reason=no_day schools=0");
});

// CK-3: F1. An EQUAL file needs at least one school (spec section 9 step 1).
test("CK-3 an EQUAL file with an empty school list fails", () => {
  const doc = equalDoc();
  doc.schools = [];
  assertRejected("CK-3", fenced(doc), /^FAIL /);
});

// CK-4: the schools field is required (spec section 9 step 8 field table).
test("CK-4 an EQUAL file with the schools array missing fails", () => {
  const doc = equalDoc();
  delete record(doc).schools;
  assertRejected("CK-4", fenced(doc), /^FAIL schema: schools: /);
});

// CK-5: no extra key at the top level (strict schema).
test("CK-5 an extra top level key fails", () => {
  const doc = equalDoc();
  record(doc).note = "extra";
  assertRejected("CK-5", fenced(doc), /Unrecognized key/);
});

// CK-6: no extra key inside a school block (strict schema).
test("CK-6 an extra key inside a school block fails", () => {
  const doc = equalDoc();
  record(doc.schools[0]).name = "School A";
  assertRejected("CK-6", fenced(doc), /^FAIL schema: schools\.0: Unrecognized key/);
});

// CK-7: diff is recomputed as collector minus primary (spec section 9 step 8).
test("CK-7 a wrong diff fails", () => {
  const doc = equalDoc();
  doc.schools[0]!.events = compared(355, 355, 1);
  assertRejected("CK-7", fenced(doc), /^FAIL S1\.events: diff 1 does not equal collector minus primary \(0\)/);
});

// CK-8: a zero diff with different source counts fails (task 3.1 acceptance).
test("CK-8 a zero diff with different source counts fails", () => {
  const doc = equalDoc();
  doc.schools[0]!.events = compared(10, 7, 0);
  assertRejected("CK-8", fenced(doc), /^FAIL S1\.events: diff 0 does not equal collector minus primary \(3\)/);
});

// CK-9: unknown error_class (spec section 9 step 8 error row).
test("CK-9 an unknown error_class fails", () => {
  const doc = errorDoc();
  doc.error!.error_class = "random_error";
  assertRejected("CK-9", fenced(doc), /^FAIL schema: error\.error_class: /);
});

// CK-10: unknown error_code (spec section 9 step 8 error row).
test("CK-10 an unknown error_code fails", () => {
  const doc = errorDoc();
  doc.error!.error_code = "server_error";
  assertRejected("CK-10", fenced(doc), /^FAIL schema: error\.error_code: /);
});

// CK-11: step is an integer 1 to 8 (spec section 9 step 8 error row).
test("CK-11 step 0 fails", () => {
  const doc = errorDoc();
  doc.error!.step = 0;
  assertRejected("CK-11", fenced(doc), /^FAIL schema: error\.step: /);
});

// CK-12: step is an integer 1 to 8 (spec section 9 step 8 error row).
test("CK-12 step 9 fails", () => {
  const doc = errorDoc();
  doc.error!.step = 9;
  assertRejected("CK-12", fenced(doc), /^FAIL schema: error\.step: /);
});

// CK-13: step is an integer 1 to 8 (spec section 9 step 8 error row).
test("CK-13 a non-integer step fails", () => {
  const doc = errorDoc();
  doc.error!.step = 1.5;
  assertRejected("CK-13", fenced(doc), /^FAIL schema: error\.step: /);
});

// CK-14: each count is an integer (spec section 9 step 8 field table).
test("CK-14 a non-integer count fails", () => {
  const doc = equalDoc();
  doc.elapsed_ms = 1.5;
  assertRejected("CK-14", fenced(doc), /^FAIL schema: elapsed_ms: must be an integer/);
});

// CK-15: a count is 0 or more (the count type of the checker, spec section 9 step 8 field table).
test("CK-15 a negative count fails", () => {
  const doc = equalDoc();
  doc.elapsed_ms = -1;
  assertRejected("CK-15", fenced(doc), /^FAIL schema: elapsed_ms: must be 0 or more/);
});

// CK-16: an EQUAL file needs identity_ok true (spec section 9 step 8 rules).
test("CK-16 an EQUAL file with identity_ok false fails", () => {
  const doc = equalDoc();
  doc.identity_ok = false;
  assertRejected("CK-16", fenced(doc), /^FAIL an EQUAL file needs identity_ok true/);
});

// CK-17: an EQUAL file needs negative_xp_rows 0 (spec section 9 step 8 rules).
test("CK-17 an EQUAL file with negative_xp_rows above 0 fails", () => {
  const doc = equalDoc();
  doc.negative_xp_rows = 1;
  assertRejected("CK-17", fenced(doc), /^FAIL an EQUAL file needs negative_xp_rows 0/);
});

// CK-18: EQUAL means every compared number equals (spec section 9 step 8 verdict row).
test("CK-18 an EQUAL file with rejected different from rejected_reference fails", () => {
  const doc = equalDoc();
  doc.rejected = 1;
  doc.rejected_reference = 0;
  assertRejected("CK-18", fenced(doc), /^FAIL an EQUAL file needs rejected equal to rejected_reference/);
});

// CK-19: EQUAL means every compared number equals (spec section 9 steps 5 and 8).
test("CK-19 an EQUAL file with different week active numbers fails", () => {
  const doc = equalDoc();
  doc.schools[0]!.week_active_collector = 25;
  doc.schools[0]!.week_active_primary = 24;
  assertRejected("CK-19", fenced(doc), /^FAIL S1: an EQUAL file needs equal week active numbers/);
});

// CK-20: an ERROR file needs the error block (spec section 9 step 7 and step 8 error row).
test("CK-20 an ERROR file without an error block fails", () => {
  const doc = errorDoc();
  delete record(doc).error;
  assertRejected("CK-20", fenced(doc), /^FAIL schema: error: /);
});

// CK-21: the error block is only with ERROR (spec section 9 step 8 error row).
test("CK-21 an EQUAL file with an error block fails", () => {
  const doc = equalDoc();
  doc.error = { error_class: "unexpected_error", error_code: "unknown", step: 1 };
  assertRejected("CK-21", fenced(doc), /Unrecognized key.*error/);
});

// CK-22: a MISMATCH is a completed comparison whose numbers differ (spec section 9 steps 8 and 9).
test("CK-22 a MISMATCH file with all diffs 0 fails", () => {
  const doc = equalDoc();
  doc.verdict = "MISMATCH";
  doc.stop_reason = "mismatch";
  assertRejected("CK-22", fenced(doc), /^FAIL /);
});

// CK-23: a MISMATCH with one nonzero diff passes.
test("CK-23 a MISMATCH file with a nonzero diff passes", () => {
  assertAccepted("CK-23", fenced(mismatchDoc()), "OK verdict=MISMATCH stop_reason=mismatch schools=1");
});

// CK-24: labels are S1, S2 ... in order (spec section 9 step 8).
test("CK-24 labels out of order fail while S1, S2 pass", () => {
  const inOrder = equalDoc();
  inOrder.schools = [school("S1"), school("S2")];
  assertAccepted("CK-24-in-order", fenced(inOrder), "OK verdict=EQUAL stop_reason=none schools=2");

  const outOfOrder = equalDoc();
  outOfOrder.schools = [school("S2"), school("S1")];
  assertRejected("CK-24-out-of-order", fenced(outOfOrder), /^FAIL /);
});

// CK-25: a duplicate label fails (spec section 9 step 8 label rule).
test("CK-25 a duplicate label fails", () => {
  const doc = equalDoc();
  doc.schools = [school("S1"), school("S1")];
  assertRejected("CK-25", fenced(doc), /^FAIL S1: label appears twice/);
});

// CK-26: no field accepts free text, so a UUID or a URL cannot pass (spec section 9 step 8).
test("CK-26 a UUID or a URL in a field fails", () => {
  const uuid = equalDoc();
  uuid.collector_commit = "123e4567-e89b-12d3-a456-426614174000";
  assertRejected("CK-26-uuid", fenced(uuid), /^FAIL schema: collector_commit: collector_commit must be 40 hexadecimal characters/);

  const url = equalDoc();
  url.schools[0]!.label = "https://example.com/student";
  assertRejected("CK-26-url", fenced(url), /^FAIL schema: schools\.0\.label: /);
});

// CK-27: day is a real calendar date (spec section 9 step 8 field table).
test("CK-27 an invalid calendar date fails", () => {
  const doc = equalDoc();
  doc.day = "2026-02-30";
  assertRejected("CK-27", fenced(doc), /day must be a real calendar date/);
});

// CK-28: the comparison day is a closed Bangkok weekday (spec section 9 step 1).
test("CK-28 an EQUAL file with a non-weekday day fails", () => {
  const doc = equalDoc();
  doc.day = "2026-09-13"; // Sunday.
  assertRejected("CK-28", fenced(doc), /^FAIL /);
});

// CK-29: a json block is required, and a plain fence is not a json block (spec section 9 step 8).
test("CK-29 a file with a plain fence but no json block fails", () => {
  const content = `# Title\n\n\`\`\`\n${JSON.stringify(equalDoc(), null, 2)}\n\`\`\`\n`;
  assertRejected("CK-29", content, /expected exactly one .*json block, found 0/);
});

// CK-30: exactly one json block (spec section 9 step 8).
test("CK-30 two json blocks fail", () => {
  const content = `${fenced(equalDoc())}\n${fenced(equalDoc())}`;
  assertRejected("CK-30", content, /expected exactly one .*json block, found 2/);
});

// CK-31: the json block is valid JSON (spec section 9 step 8).
test("CK-31 an invalid json block fails", () => {
  const content = "# Title\n\n```json\n{ this is not json }\n```\n";
  assertRejected("CK-31", content, /the json block is not valid JSON/);
});

// CK-32: the file holds one title line (spec section 9 step 8).
test("CK-32 a missing title line fails", () => {
  const content = fenced(equalDoc()).split("\n").slice(2).join("\n");
  assertRejected("CK-32", content, /line 1 must be the one title line/);
});

// CK-33: the file holds one fenced json block (spec section 9 step 8).
test("CK-33 a file with no fenced block fails", () => {
  const content = "# Title\n\nNo block here.\n";
  assertRejected("CK-33", content, /expected exactly one .*json block, found 0/);
});

// CK-34: only the title line sits outside the block (spec section 9 step 8).
test("CK-34 extra text outside the json block fails", () => {
  const content = `${fenced(equalDoc())}\nA note outside the block.\n`;
  assertRejected("CK-34", content, /expected only the title line outside the block/);
});

// CK-35: EQUAL pairs with stop_reason none (spec section 9 step 8 verdict row).
test("CK-35 an EQUAL file with stop_reason mismatch fails", () => {
  const doc = equalDoc();
  doc.stop_reason = "mismatch";
  assertRejected("CK-35", fenced(doc), /^FAIL schema: stop_reason: /);
});

// CK-36: collector_commit is 40 hexadecimal characters (spec section 9 step 8 field table).
test("CK-36 a collector_commit that is not 40 hexadecimal characters fails", () => {
  const doc = equalDoc();
  doc.collector_commit = "0123456789abcdef0123456789abcdef0123456";
  assertRejected("CK-36", fenced(doc), /collector_commit must be 40 hexadecimal characters/);
});

// ---------------------------------------------------------------------------
// Round 2: tests for the Phase 3 audit findings (task 3.4). Each title starts
// with its id and the rule. The ids continue after CK-36.
// ---------------------------------------------------------------------------

const LEAK_URL = "https://leak.example.com/evidence";
const LEAK_UUID = "123e4567-e89b-12d3-a456-426614174000";
const LEAK_MARKER = "LEAKMARKER7F3A9";
const LEAK_TEXTS: ReadonlyArray<readonly [string, string]> = [
  ["URL", LEAK_URL],
  ["UUID", LEAK_UUID],
  ["marker", LEAK_MARKER],
];

/**
 * Runs the checker on one file that must be rejected, and asserts that no text
 * of the file appears in stdout or stderr (spec section 9 steps 3 and 7).
 * @param id The test id.
 * @param content The whole evidence file.
 */
function assertRejectedPrivately(id: string, content: string): void {
  const run = runChecker(writeEvidence(id, content));
  assert.equal(run.status, 1, `${id}: expected exit 1, got ${String(run.status)}; first line: ${run.firstLine}`);
  for (const [label, value] of LEAK_TEXTS) {
    assert.ok(!run.stdout.includes(value), `${id}: stdout echoed the ${label}`);
    assert.ok(!run.stderr.includes(value), `${id}: stderr echoed the ${label}`);
  }
}

/**
 * Renders an EQUAL file whose event number tokens are raw JSON text, so a test
 * can write a token that JSON.stringify cannot keep (a fraction or 1e-400).
 * @param collector Raw JSON text of the events collector count.
 * @param primary Raw JSON text of the events primary count.
 * @param diff Raw JSON text of the events diff.
 * @returns The whole markdown file text.
 */
function rawEvents(collector: string, primary: string, diff = "0"): string {
  const json = JSON.stringify(equalDoc(), null, 2)
    .replace('"collector": 355', `"collector": ${collector}`)
    .replace('"primary": 355', `"primary": ${primary}`)
    .replace('"diff": 0', `"diff": ${diff}`);
  return `# Production equality evidence (test fixture)\n\n\`\`\`json\n${json}\n\`\`\`\n`;
}

// CK-37: the day is before run_date (spec section 9 step 1, EQ-5).
test("CK-37 date window: an EQUAL day equal to run_date fails", () => {
  const doc = equalDoc();
  doc.day = "2026-12-11";
  doc.run_date = "2026-12-11";
  assertRejected("CK-37", fenced(doc), /^FAIL /);
});

// CK-38: the day is before run_date (spec section 9 step 1, EQ-5).
test("CK-38 date window: an EQUAL day after run_date fails", () => {
  const doc = equalDoc();
  doc.day = "2026-12-14";
  doc.run_date = "2026-12-11";
  assertRejected("CK-38", fenced(doc), /^FAIL /);
});

// CK-39: the day is within the 90 calendar days before run_date (spec section 9 step 1).
test("CK-39 date window: an EQUAL day 91 days before run_date fails", () => {
  const doc = equalDoc();
  doc.day = "2026-09-11"; // Friday, 91 days before 2026-12-11.
  doc.run_date = "2026-12-11";
  assertRejected("CK-39", fenced(doc), /^FAIL /);
});

// CK-40: the day of a completed MISMATCH is a closed Bangkok weekday (spec section 9 step 1).
test("CK-40 date window: a MISMATCH on a Sunday fails", () => {
  const doc = mismatchDoc();
  doc.day = "2026-09-13"; // Sunday.
  doc.run_date = "2026-12-11";
  assertRejected("CK-40", fenced(doc), /^FAIL /);
});

// CK-41: the day 1 day before run_date is in the window (spec section 9 step 1).
test("CK-41 date window: an EQUAL day 1 day before run_date passes", () => {
  const doc = equalDoc();
  doc.day = "2026-12-10"; // Thursday.
  doc.run_date = "2026-12-11";
  assertAccepted("CK-41", fenced(doc), "OK verdict=EQUAL stop_reason=none schools=1");
});

// CK-42: the day exactly 90 days before run_date is in the window (spec section 9 step 1).
test("CK-42 date window: an EQUAL day exactly 90 days before run_date passes", () => {
  const doc = equalDoc();
  doc.day = "2026-09-11"; // Friday, 90 days before 2026-12-10.
  doc.run_date = "2026-12-10";
  assertAccepted("CK-42", fenced(doc), "OK verdict=EQUAL stop_reason=none schools=1");
});

// CK-43: the date window applies only to a completed verdict (spec section 9 step 1).
test("CK-43 date window: an ERROR no_day file with day equal to run_date stays valid", () => {
  const doc = errorDoc();
  doc.day = "2026-12-11";
  doc.run_date = "2026-12-11";
  assertAccepted("CK-43", fenced(doc), "OK verdict=ERROR stop_reason=no_day schools=0");
});

// CK-44: the school set holds schools with an event (spec section 6 EQ-6 and section 9 step 1).
test("CK-44 school set: an EQUAL school with events 0 on both sides fails", () => {
  const doc = equalDoc();
  doc.schools[0]!.events = compared(0, 0);
  assertRejected("CK-44", fenced(doc), /^FAIL /);
});

// CK-45: the school set holds schools with an event (spec section 6 EQ-6 and section 9 step 1).
test("CK-45 school set: an EQUAL school with all five counts zero fails", () => {
  const doc = equalDoc();
  for (const key of ["events", "lessons", "items", "xp", "active"] as const) {
    doc.schools[0]![key] = compared(0, 0);
  }
  assertRejected("CK-45", fenced(doc), /^FAIL /);
});

// CK-46: a completed verdict needs at least one school (spec section 9 step 1; A-P3-2).
test("CK-46 school set: a MISMATCH with no school fails", () => {
  const doc = equalDoc();
  doc.verdict = "MISMATCH";
  doc.stop_reason = "mismatch";
  doc.schools = [];
  doc.identity_ok = false;
  assertRejected("CK-46", fenced(doc), /^FAIL /);
});

// CK-47: the school rule leaves an ERROR record valid (spec section 9 step 1 and step 8).
test("CK-47 school set: an ERROR error file with no school stays valid", () => {
  const doc = errorDoc();
  doc.stop_reason = "error";
  doc.error = { error_class: "query_error", error_code: "query_response_invalid", step: 5 };
  assertAccepted("CK-47", fenced(doc), "OK verdict=ERROR stop_reason=error schools=0");
});

// CK-48: a count is an exact integer and an unequal pair fails (spec section 9 step 8; adversarial F1).
test("CK-48 exact integers: unequal counts beyond 2^53 with diff 0 fail", () => {
  assertRejected("CK-48", rawEvents("9007199254740993", "9007199254740992", "0"), /^FAIL /);
});

// CK-49: a count token is a decimal integer (spec section 9 step 8; adversarial F1).
test("CK-49 exact integers: a fraction token that rounds to an integer fails", () => {
  assertRejected("CK-49", rawEvents("355.000000000000001", "355", "0"), /^FAIL /);
});

// CK-50: a count token is a decimal integer (spec section 9 step 8; adversarial F1).
test("CK-50 exact integers: an underflow token 1e-400 fails", () => {
  assertRejected("CK-50", rawEvents("1e-400", "0", "0"), /^FAIL /);
});

// CK-51: a count token is a decimal integer (spec section 9 step 8; adversarial F1).
test("CK-51 exact integers: an exponent token 3.55e2 fails", () => {
  assertRejected("CK-51", rawEvents("3.55e2", "355", "0"), /^FAIL /);
});

// CK-52: the largest safe integer is a valid exact count (spec section 9 step 8; adversarial F1).
test("CK-52 exact integers: 9007199254740991 on both sides passes", () => {
  assertAccepted("CK-52", rawEvents("9007199254740991", "9007199254740991", "0"), "OK verdict=EQUAL stop_reason=none schools=1");
});

// CK-53: a source count is 0 or more (spec sections 4 and 9 step 5; adversarial F2).
test("CK-53 negative source counts: EQUAL negative events fail", () => {
  const doc = equalDoc();
  doc.schools[0]!.events = compared(-1, -1);
  assertRejected("CK-53", fenced(doc), /^FAIL /);
});

// CK-54: a source count is 0 or more (spec sections 4 and 9 step 5; adversarial F2).
test("CK-54 negative source counts: EQUAL negative lessons fail", () => {
  const doc = equalDoc();
  doc.schools[0]!.lessons = compared(-1, -1);
  assertRejected("CK-54", fenced(doc), /^FAIL /);
});

// CK-55: a source count is 0 or more (spec sections 4 and 9 step 5; adversarial F2).
test("CK-55 negative source counts: EQUAL negative items fail", () => {
  const doc = equalDoc();
  doc.schools[0]!.items = compared(-1, -1);
  assertRejected("CK-55", fenced(doc), /^FAIL /);
});

// CK-56: a source count is 0 or more (spec sections 4 and 9 step 5; adversarial F2).
test("CK-56 negative source counts: EQUAL negative XP fail", () => {
  const doc = equalDoc();
  doc.schools[0]!.xp = compared(-1, -1);
  assertRejected("CK-56", fenced(doc), /^FAIL /);
});

// CK-57: a source count is 0 or more (spec sections 4 and 9 step 5; adversarial F2).
test("CK-57 negative source counts: EQUAL negative active fail", () => {
  const doc = equalDoc();
  doc.schools[0]!.active = compared(-1, -1);
  assertRejected("CK-57", fenced(doc), /^FAIL /);
});

// CK-58: a difference is signed collector minus primary (spec section 9 step 8).
test("CK-58 negative source counts: a MISMATCH with a true negative diff passes", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(3, 5); // diff -2.
  assertAccepted("CK-58", fenced(doc), "OK verdict=MISMATCH stop_reason=mismatch schools=1");
});

// CK-59: a rejected file never echoes its text (spec section 9 steps 3 and 7; review B F1).
test("CK-59 fixed diagnostics: an extra key with a URL, a UUID and a marker is not echoed", () => {
  const doc = equalDoc();
  record(doc)[`extra ${LEAK_URL} ${LEAK_UUID} ${LEAK_MARKER}`] = 1;
  assertRejectedPrivately("CK-59", fenced(doc));
});

// CK-60: a rejected file never echoes its text (spec section 9 steps 3 and 7; review B F1).
test("CK-60 fixed diagnostics: a string value that should be a number is not echoed", () => {
  const doc = equalDoc();
  record(doc.schools[0]!.events).collector = `${LEAK_URL} ${LEAK_UUID} ${LEAK_MARKER}`;
  assertRejectedPrivately("CK-60", fenced(doc));
});

// CK-61: no UUID or URL sits anywhere in the evidence (spec section 9 step 8; review B F2).
test("CK-61 fixed diagnostics: a title line with a URL or a UUID fails and is not echoed", () => {
  const content = `# Production equality evidence ${LEAK_URL} ${LEAK_UUID} ${LEAK_MARKER}\n\n\`\`\`json\n${JSON.stringify(equalDoc(), null, 2)}\n\`\`\`\n`;
  assertRejectedPrivately("CK-61", content);
});

// CK-62: no_day denotes the failed day probe in step 1 (spec section 9 steps 1, 7 and 8; A-P3-5).
test("CK-62 no_day step: an ERROR no_day file with step 8 fails", () => {
  const doc = errorDoc();
  doc.error!.step = 8;
  assertRejected("CK-62", fenced(doc), /^FAIL /);
});

// CK-63: no_day denotes the failed day probe in step 1 (spec section 9 steps 1 and 8).
test("CK-63 no_day step: an ERROR no_day file with step 1 passes", () => {
  const doc = errorDoc();
  doc.error!.step = 1;
  assertAccepted("CK-63", fenced(doc), "OK verdict=ERROR stop_reason=no_day schools=0");
});

// CK-64: EQUAL means every diff is 0 (spec section 9 step 8 verdict row; A-P3-3).
test("CK-64 test gap: an EQUAL file with unequal counts and the correct nonzero diff fails", () => {
  const doc = equalDoc();
  doc.schools[0]!.events = compared(356, 355);
  assertRejected("CK-64", fenced(doc), /^FAIL /);
});

// CK-65: a MISMATCH has one number that differs (spec section 9 steps 8 and 9; A-P3-4).
test("CK-65 test gap: a valid MISMATCH for identity_ok false passes", () => {
  const doc = mismatchDoc();
  doc.identity_ok = false;
  doc.schools[0]!.events = compared(355, 355);
  assertAccepted("CK-65", fenced(doc), "OK verdict=MISMATCH stop_reason=mismatch schools=1");
});

// CK-66: a MISMATCH has one number that differs (spec section 9 steps 6, 8 and 9; A-P3-4).
test("CK-66 test gap: a valid MISMATCH for unequal rejected counts passes", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(355, 355);
  doc.rejected = 1;
  doc.rejected_reference = 0;
  assertAccepted("CK-66", fenced(doc), "OK verdict=MISMATCH stop_reason=mismatch schools=1");
});

// CK-67: a MISMATCH has one number that differs (spec section 9 steps 5, 8 and 9; A-P3-4).
test("CK-67 test gap: a valid MISMATCH for unequal week active numbers passes", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(355, 355);
  doc.schools[0]!.week_active_collector = 25;
  doc.schools[0]!.week_active_primary = 24;
  assertAccepted("CK-67", fenced(doc), "OK verdict=MISMATCH stop_reason=mismatch schools=1");
});

// ---------------------------------------------------------------------------
// Round 3: tests for the Phase 3 re-review of Review A (task 3.6). Each title
// starts with its id and the rule. The ids continue after CK-67.
// ---------------------------------------------------------------------------

// CK-68: the school set holds schools with an event, for every completed verdict (spec section 6 EQ-6; A-P3-2).
test("CK-68 school set: a MISMATCH school with events 0 on both sides fails", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(0, 0);
  doc.identity_ok = false;
  assertRejected("CK-68", fenced(doc), /^FAIL /);
});

// CK-69: a school with events on one side only is a school with an event (spec section 6 EQ-6; A-P3-2 control).
test("CK-69 school set: a MISMATCH school with events on one side only passes", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(0, 5); // diff -5.
  assertAccepted("CK-69", fenced(doc), "OK verdict=MISMATCH stop_reason=mismatch schools=1");
});

// CK-70: a source count is 0 or more, for every completed verdict (spec sections 4 and 9 step 5; F2).
test("CK-70 negative source counts: a MISMATCH with negative collector events fails", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(-1, 355); // diff -356.
  assertRejected("CK-70", fenced(doc), /^FAIL /);
});

// CK-71: a source count is 0 or more, for every completed verdict (spec sections 4 and 9 step 5; F2).
test("CK-71 negative source counts: a MISMATCH with negative collector lessons fails", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.lessons = compared(-1, 0); // diff -1.
  assertRejected("CK-71", fenced(doc), /^FAIL /);
});

// CK-72: a source count is 0 or more, for every completed verdict (spec sections 4 and 9 step 5; F2).
test("CK-72 negative source counts: a MISMATCH with negative collector items fails", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.items = compared(-1, 0); // diff -1.
  assertRejected("CK-72", fenced(doc), /^FAIL /);
});

// CK-73: a source count is 0 or more, for every completed verdict (spec sections 4 and 9 step 5; F2).
test("CK-73 negative source counts: a MISMATCH with negative collector active fails", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.active = compared(-1, 0); // diff -1.
  assertRejected("CK-73", fenced(doc), /^FAIL /);
});

// CK-74: a source count is 0 or more on the Primary side too (spec sections 4 and 9 step 5; F2).
test("CK-74 negative source counts: a MISMATCH with negative primary events fails", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(355, -1); // diff 356.
  assertRejected("CK-74", fenced(doc), /^FAIL /);
});

// CK-75: a valid MISMATCH with nonnegative counts stays valid (spec sections 4 and 9 steps 5 and 8; F2 control).
test("CK-75 negative source counts: a MISMATCH with nonnegative counts and a nonzero diff passes", () => {
  const doc = mismatchDoc();
  doc.schools[0]!.events = compared(355, 355);
  doc.schools[0]!.lessons = compared(3, 1); // diff 2.
  assertAccepted("CK-75", fenced(doc), "OK verdict=MISMATCH stop_reason=mismatch schools=1");
});
