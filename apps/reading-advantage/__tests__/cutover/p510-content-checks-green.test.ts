/** @jest-environment node */
/**
 * P5.10 Green-owned: the content-only night runs the content-only check.
 *
 * Review A F1 (Blocker) found step 3 calling the P5.5 full-migration scripts,
 * which fail on a content-only target. Step 3 now calls
 * `scripts/content-checks-local.mjs`. The P5.5 scripts stay in the folder as
 * rehearsal evidence and are not used on the content-only night.
 * Review A F2 (Minor) found the `<reserved-school-uuid>` placeholder with no
 * lookup. Step 7 now carries the read-only lookup on the exact reserved
 * school name. This file is Green-owned; no Red file changed.
 */
import fs from "node:fs";
import path from "node:path";

const TRACK = [
  path.join(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    "measure",
    "archive",
    "reading_standard_base_20261126",
  ),
  path.join(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    "measure",
    "tracks",
    "reading_standard_base_20261126",
  ),
].find((dir) => fs.existsSync(dir)) as string;

function doc(name: string): string {
  return fs.readFileSync(path.join(TRACK, name), "utf8");
}

/** Returns the step 3 section text (the step 3 heading through the next step heading). */
function stepThree(): string {
  const text = doc("cutover-runbook.md");
  const start = text.search(/^##\s+3\./m);
  const rest = start < 0 ? "" : text.slice(start);
  const next = rest.slice(1).search(/^##\s+\d+\./m);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

describe("P5.10 Green step 3 runs the content-only check", () => {
  test("step 3 calls content-checks-local.mjs and not the P5.5 scripts", () => {
    const step = stepThree();
    expect(`step_found=${step.length > 0}`).toBe("step_found=true");
    expect(
      `content_check=${step.includes("scripts/content-checks-local.mjs")}`,
    ).toBe("content_check=true");
    expect(`old_check=${step.includes("scripts/checks-local.mjs")}`).toBe(
      "old_check=false",
    );
    expect(`old_readers=${step.includes("scripts/readers-local.mjs")}`).toBe(
      "old_readers=false",
    );
  });

  test("the runbook names the P5.5 scripts as not used on the content-only night", () => {
    const text = doc("cutover-runbook.md");
    expect(
      `not_used=${/not used on the content-only night/.test(text)}`,
    ).toBe("not_used=true");
  });

  test("step 7 carries the reserved school lookup on the exact school name", () => {
    const text = doc("cutover-runbook.md");
    expect(
      `lookup=${text.includes("SELECT id FROM schools WHERE name = 'Reserved school (no school)'")}`,
    ).toBe("lookup=true");
    expect(`placeholder=${text.includes("<reserved-school-uuid>")}`).toBe(
      "placeholder=false",
    );
  });
});

describe("P5.10 Green content-check script states the content scope", () => {
  const SCRIPT = path.join(TRACK, "scripts", "content-checks-local.mjs");

  test("the script file exists and is not the P5.5 check", () => {
    expect(`script_present=${fs.existsSync(SCRIPT)}`).toBe(
      "script_present=true",
    );
  });

  test("the script compares exactly the nine content tables", () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    for (const pair of [
      '"article","articles"',
      '"MultipleChoiceQuestion","multiple_choice_questions"',
      '"ShortAnswerQuestion","short_answer_questions"',
      '"LongAnswerQuestion","long_answer_questions"',
      '"stories","stories"',
      '"chapters","chapters"',
      '"story_timepoints","story_timepoints"',
      '"genre_adjacencies","genre_adjacencies"',
      '"ra_cefr_mappings","ra_cefr_mappings"',
    ]) {
      expect(`${pair}=${source.includes(pair)}`).toBe(`${pair}=true`);
    }
  });

  test("the script checks author_id null, user-scoped zero, and the reserved school", () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    expect(`author=${/author_id is not null/.test(source)}`).toBe(
      "author=true",
    );
    expect(`scoped=${/user-scoped target tables hold no rows/.test(source)}`).toBe(
      "scoped=true",
    );
    expect(`reserved=${source.includes("reserved-no-school")}`).toBe(
      "reserved=true",
    );
    expect(`seeded=${source.includes("c0deca00-0000-4000-8000-000000000001")}`).toBe(
      "seeded=true",
    );
  });

  test("the script prints one PASS or FAIL per check and exits 0 only when all pass", () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    expect(`pass_fail=${/PASS.*FAIL/.test(source)}`).toBe("pass_fail=true");
    expect(`exit=${/process\.exit\(res\.every\(Boolean\) \? 0 : 1\)/.test(source)}`).toBe(
      "exit=true",
    );
  });

  test("the script prints counts and table names only, no user data", () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    expect(`email=${/email/i.test(source)}`).toBe("email=false");
    expect(`password=${/password/i.test(source)}`).toBe("password=false");
  });
});
