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
