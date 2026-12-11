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

const MSG_DAY_FORMAT = "day must be YYYY-MM-DD";
const MSG_DAY_REAL = "day must be a real calendar date";
const MSG_INTEGER = "must be an integer";
const MSG_COUNT = "must be 0 or more";
const MSG_LABEL = "label must be S1, S2, ...";
const MSG_COMMIT = "collector_commit must be 40 hexadecimal characters";

/** The only schema messages that the checker prints. Each one is a fixed text of this file. */
const OWN_MESSAGES = new Set([MSG_DAY_FORMAT, MSG_DAY_REAL, MSG_INTEGER, MSG_COUNT, MSG_LABEL, MSG_COMMIT]);

const dayText = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, MSG_DAY_FORMAT)
  .refine(isRealDay, MSG_DAY_REAL);
const integer = z.number().int(MSG_INTEGER);
const count = z.number().int(MSG_INTEGER).min(0, MSG_COUNT);
const compared = z.strictObject({ collector: integer, primary: integer, diff: integer });

const schoolSchema = z.strictObject({
  label: z.string().regex(/^S[1-9][0-9]?$/, MSG_LABEL),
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
  collector_commit: z.string().regex(/^[0-9a-f]{40}$/, MSG_COMMIT),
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

/** The field names of the schema. Only these names may appear in a message. */
const KNOWN_NAMES = new Set<string>([
  ...Object.keys(schoolSchema.shape),
  ...Object.keys(compared.shape),
  ...Object.keys(equalSchema.shape),
  ...Object.keys(errorSchema.shape),
  ...Object.keys(errorSchema.shape.error.shape),
]);

/**
 * Names one path segment or key without printing text of the file.
 * @param segment A key or an array index of a Zod issue.
 * @returns The segment when it is an index or a field name of the schema, else a fixed mark.
 */
function safeSegment(segment: PropertyKey): string {
  if (typeof segment === "number") return String(segment);
  return typeof segment === "string" && KNOWN_NAMES.has(segment) ? segment : "?";
}

/**
 * Gives a fixed text for one Zod issue. The checker never prints a Zod message, a value or an
 * unknown key name (spec section 9 steps 3 and 7: no input value in any output).
 * @param issue The Zod issue.
 * @returns A fixed text, with at most a field name of the schema.
 */
function issueText(issue: z.ZodIssue): string {
  if (issue.code === "unrecognized_keys") {
    return `Unrecognized key: ${issue.keys.map((key) => (KNOWN_NAMES.has(key) ? key : "(name not shown)")).join(", ")}`;
  }
  if (OWN_MESSAGES.has(issue.message)) return issue.message;
  if (issue.code === "invalid_type") return "wrong type";
  if (issue.code === "invalid_literal" || issue.code === "invalid_enum_value") return "value not allowed";
  return "invalid value";
}

const URL_PATTERN = /[a-z][a-z0-9+.-]*:\/\/|\bwww\./i;
const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * Extracts the JSON block of an evidence file and checks the file shape.
 * @param text The whole markdown file.
 * @returns The JSON text of the one fenced block.
 */
function extractJsonBlock(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (!/^#\s+\S/.test(lines[0] ?? "")) fail("line 1 must be the one title line, a markdown heading");
  // Spec step 8: no UUID or URL anywhere in the evidence, and step 3: print no URL.
  if (URL_PATTERN.test(lines[0] ?? "") || UUID_PATTERN.test(lines[0] ?? "")) {
    fail("the title line must hold no URL and no UUID");
  }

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
 * Counts the number tokens of a JSON text that are not exact decimal integers in the safe range.
 * `JSON.parse` loses an integer past 2^53 and rounds a fraction or an exponent, so the checker
 * reads the raw tokens (spec step 8: an integer in each count field).
 * @param json The JSON text, already known to be valid JSON.
 * @returns The count of bad number tokens.
 */
function countBadNumberTokens(json: string): number {
  const limit = BigInt(Number.MAX_SAFE_INTEGER);
  let bad = 0;
  for (let i = 0; i < json.length; i += 1) {
    const char = json[i]!;
    if (char === '"') {
      i += 1;
      while (i < json.length && json[i] !== '"') i += json[i] === "\\" ? 2 : 1;
    } else if (/[-0-9]/.test(char)) {
      const token = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(json.slice(i))![0];
      i += token.length - 1;
      const exact = /^-?(?:0|[1-9]\d*)$/.test(token);
      const value = exact ? BigInt(token) : 0n;
      if (!exact || value > limit || value < -limit) bad += 1;
    }
  }
  return bad;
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
    for (const issue of parsed.error.issues) {
      fail(`schema: ${issue.path.map(safeSegment).join(".") || "(root)"}: ${issueText(issue)}`);
    }
    return null;
  }
  const bad = countBadNumberTokens(block);
  if (bad > 0) fail(`${bad} number tokens are not exact integers within the safe range`);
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

  if (document.verdict === "EQUAL" || document.verdict === "MISMATCH") {
    // Spec step 1: the day is a closed Bangkok weekday (Monday to Friday), before today in Bangkok,
    // within the last 90 days, with at least 1 school. The checker reads today from run_date.
    const weekday = new Date(`${document.day}T00:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6) fail("a completed file needs a day from Monday to Friday");
    const dayMs = Date.parse(`${document.day}T00:00:00Z`);
    const daysBefore = (Date.parse(`${document.run_date}T00:00:00Z`) - dayMs) / 86_400_000;
    if (daysBefore < 1 || daysBefore > 90) fail("a completed file needs a day 1 to 90 days before run_date");
    if (document.schools.length < 1) fail("a completed file needs at least 1 school");
  }

  if (document.verdict === "ERROR" && document.stop_reason === "no_day" && document.error.step !== 1) {
    // Spec steps 1 and 8: the stop reason no_day is the failed day probe of step 1.
    fail("a no_day file needs step 1");
  }

  if (document.verdict === "EQUAL" || document.verdict === "MISMATCH") {
    for (const school of document.schools) {
      // Spec section 6 EQ-6: the compared set is the schools with one event or more, so a school
      // needs events on at least one side. This holds for EQUAL and MISMATCH files.
      if (school.events.collector === 0 && school.events.primary === 0) {
        fail(`${school.label}: a completed school needs events above 0 on one side`);
      }
      // Spec section 4 and step 5: a source count is a metric, so it is 0 or more. The diff stays
      // signed. This holds for EQUAL and MISMATCH files. The xp count is not part of this rule.
      for (const key of COMPARED_KEYS) {
        if (key === "xp") continue;
        if (school[key].collector < 0 || school[key].primary < 0) {
          fail(`${school.label}.${key}: a completed file needs a source count of 0 or more`);
        }
      }
    }
  }

  if (document.verdict === "EQUAL") {
    for (const school of document.schools) {
      // Spec section 6 EQ-6: an EQUAL school has events on both sides.
      if (school.events.collector === 0 || school.events.primary === 0) {
        fail(`${school.label}: an EQUAL school needs events above 0`);
      }
      // Spec section 4 and step 5: the xp source count is 0 or more in an EQUAL file.
      if (school.xp.collector < 0 || school.xp.primary < 0) {
        fail(`${school.label}.xp: an EQUAL file needs a source count of 0 or more`);
      }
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
