/**
 * Strict checker of a production equality evidence file (track `metric_definitions_20261211`,
 * section 9 step 8). It reads one markdown file with one title line and one fenced `json` block,
 * parses the block with a strict zod schema (no extra key), and applies the rules of the text
 * under the field table of section 9 step 8.
 *
 * Usage: tsx measure/tracks/metric_definitions_20261211/evidence/check-evidence.ts <file.md>
 * Exit 0 when the file is well formed; exit 1 with messages when it is not.
 */
import { readFileSync } from "node:fs";
import { z } from "zod";

const FAILURES: string[] = [];

/**
 * Records one failure.
 * @param message What is wrong.
 */
function fail(message: string): void {
  FAILURES.push(message);
}

/**
 * Tells whether a text is a real calendar date.
 * @param value The text `YYYY-MM-DD`.
 * @returns True for a real date.
 */
function isRealDay(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const dayText = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "day must be YYYY-MM-DD")
  .refine(isRealDay, "day must be a real calendar date");
const integer = z.number().int("must be an integer");
const count = z.number().int("must be an integer").min(0, "must be 0 or more");
const compared = z.strictObject({ collector: integer, primary: integer, diff: integer });

const schoolSchema = z.strictObject({
  label: z.string().regex(/^S[1-9][0-9]?$/, "label must be S1, S2, ..."),
  events: compared,
  lessons: compared,
  items: compared,
  xp: compared,
  active: compared,
  primary_total_students: count,
  week_active_collector: count,
  week_active_primary: count,
});

const common = {
  day: dayText,
  run_date: dayText,
  collector_commit: z.string().regex(/^[0-9a-f]{40}$/, "collector_commit must be 40 hexadecimal characters"),
  schools: z.array(schoolSchema),
  identity_ok: z.boolean(),
  rejected: count,
  rejected_reference: count,
  negative_xp_rows: count,
  elapsed_ms: count,
};

const equalSchema = z.strictObject({
  ...common,
  verdict: z.literal("EQUAL"),
  stop_reason: z.literal("none"),
});

const mismatchSchema = z.strictObject({
  ...common,
  verdict: z.literal("MISMATCH"),
  stop_reason: z.literal("mismatch"),
});

const errorSchema = z.strictObject({
  ...common,
  verdict: z.literal("ERROR"),
  stop_reason: z.enum(["error", "no_day"]),
  error: z.strictObject({
    error_class: z.enum(["query_error", "schema_parse_error", "collector_error", "unexpected_error"]),
    error_code: z.enum(["negative_xp", "program_not_supported", "query_response_invalid", "unknown"]),
    step: z.number().int().min(1).max(8),
  }),
});

const documentSchema = z.discriminatedUnion("verdict", [equalSchema, mismatchSchema, errorSchema]);

type EvidenceDocument = z.infer<typeof documentSchema>;
type Compared = z.infer<typeof compared>;

const COMPARED_KEYS = ["events", "lessons", "items", "xp", "active"] as const;

/**
 * Extracts the JSON block of an evidence file and checks the file shape.
 * @param text The whole markdown file.
 * @returns The JSON text of the one fenced block.
 */
function extractJsonBlock(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (!/^#\s+\S/.test(lines[0] ?? "")) fail("line 1 must be the one title line, a markdown heading");

  const starts = lines.map((line, index) => (/^```json\s*$/.test(line) ? index : -1)).filter((index) => index >= 0);
  if (starts.length !== 1) {
    fail(`expected exactly one \`\`\`json block, found ${starts.length}`);
    return "";
  }
  const start = starts[0]!;
  const end = lines.findIndex((line, index) => index > start && /^```\s*$/.test(line));
  if (end < 0) {
    fail("the json block is not closed");
    return "";
  }
  const outside = lines.filter((_, index) => index < start || index > end).filter((line) => line.trim() !== "");
  if (outside.length !== 1) fail(`expected only the title line outside the block, found ${outside.length} text lines`);
  return lines.slice(start + 1, end).join("\n");
}

/**
 * Reads and checks the evidence file.
 * @param path The path of the evidence file.
 * @returns The parsed document, or null when the shape is wrong.
 */
function readEvidence(path: string): EvidenceDocument | null {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    fail(`cannot read the evidence file: ${path}`);
    return null;
  }
  const block = extractJsonBlock(text);
  if (block.trim() === "") {
    fail("the json block is empty or missing");
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(block);
  } catch {
    fail("the json block is not valid JSON");
    return null;
  }
  const parsed = documentSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) fail(`schema: ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    return null;
  }
  return parsed.data;
}

/**
 * Checks the rules of section 9 step 8 on a parsed document.
 * @param document The parsed evidence document.
 */
function checkRules(document: EvidenceDocument): void {
  const labels = new Set<string>();
  for (const [index, school] of document.schools.entries()) {
    if (labels.has(school.label)) fail(`${school.label}: label appears twice`);
    labels.add(school.label);
    // Spec step 8: the labels are S1, S2 and so on, in order.
    if (school.label !== `S${index + 1}`) fail(`schools.${index}: label must be S${index + 1}`);
    for (const key of COMPARED_KEYS) {
      const value: Compared = school[key];
      const expected = value.collector - value.primary;
      if (value.diff !== expected) {
        fail(`${school.label}.${key}: diff ${value.diff} does not equal collector minus primary (${expected})`);
      }
    }
  }

  if (document.verdict === "EQUAL") {
    // Spec step 1: the day is a closed Bangkok weekday (Monday to Friday) with at least 1 school.
    const weekday = new Date(`${document.day}T00:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6) fail("an EQUAL file needs a day from Monday to Friday");
    if (document.schools.length < 1) fail("an EQUAL file needs at least 1 school");
    for (const school of document.schools) {
      for (const key of COMPARED_KEYS) {
        if (school[key].diff !== 0) fail(`${school.label}.${key}: an EQUAL file needs every diff 0`);
      }
      if (school.week_active_collector !== school.week_active_primary) {
        fail(`${school.label}: an EQUAL file needs equal week active numbers`);
      }
    }
    if (!document.identity_ok) fail("an EQUAL file needs identity_ok true");
    if (document.negative_xp_rows !== 0) fail("an EQUAL file needs negative_xp_rows 0");
    if (document.rejected !== document.rejected_reference) {
      fail("an EQUAL file needs rejected equal to rejected_reference");
    }
  }

  if (document.verdict === "MISMATCH") {
    // Spec step 9: a MISMATCH is a completed comparison with a difference. Every number that
    // step 8 compares must equal in an EQUAL file, so one of them must differ here.
    const differs =
      !document.identity_ok ||
      document.rejected !== document.rejected_reference ||
      document.schools.some(
        (school) =>
          school.week_active_collector !== school.week_active_primary ||
          COMPARED_KEYS.some((key) => school[key].diff !== 0),
      );
    if (!differs) fail("a MISMATCH file needs at least one number that differs");
  }
}

const path = process.argv[2];
if (!path) {
  console.error("usage: check-evidence.ts <evidence file>");
  process.exit(1);
}

const document = readEvidence(path);
if (document) checkRules(document);

if (FAILURES.length > 0) {
  for (const message of FAILURES) console.error(`FAIL ${message}`);
  console.error(`FAILED ${FAILURES.length}`);
  process.exit(1);
}

const schools = document?.schools.length ?? 0;
console.log(`OK verdict=${document?.verdict} stop_reason=${document?.stop_reason} schools=${schools}`);
process.exit(0);
