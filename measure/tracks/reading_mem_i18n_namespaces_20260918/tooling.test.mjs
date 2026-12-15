/**
 * Tooling tests of track reading_mem_i18n_namespaces_20260918 (artifact tests, evidence class: tooling).
 * Run: `node --test "$T/tooling.test.mjs"`.
 *
 * Each case runs a script of this folder on fixture JSON in a temporary folder. It checks the exit status and
 * the named reason. These tests prove the measure tools reject stale, missing, duplicate and false evidence.
 * They prove nothing about the apps.
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const T = dirname(fileURLToPath(import.meta.url));
const REV = "a".repeat(40);
const LOCALES = ["en", "th"];

const run = (script, args, env = {}) => {
  const r = spawnSync(process.execPath, [join(T, script), ...args], { encoding: "utf8", env: { ...process.env, ...env } });
  return { code: r.status, out: r.stdout, err: r.stderr, text: `${r.stdout}\n${r.stderr}` };
};
const write = (dir, name, value) => writeFileSync(join(dir, name), typeof value === "string" ? value : JSON.stringify(value));

/** A group that no layout needs. Its size makes the gzip saving of a split larger than the gzip overhead of a boundary. */
const BIG = { text: Array.from({ length: 400 }, (_, i) => `word${(i * 7919) % 1009}`).join(" ") };

/** Catalogues: Reading has a T-1 child, Primary has a T-2 group. */
const CATALOGUE = {
  reading: { pages: { a: { x: "1" }, s: { y: "2" }, teacher: { AssignmentPage: { t: "3" }, Other: { o: "4" } }, admin: { z: "5" }, big: BIG } },
  primary: { Error: { e: "1" }, Reports: { r: { a: "2" } }, TeacherStudents: { t: "3" }, TeacherOther: { o: "4" }, Admin: { z: "5" }, Big: BIG },
};
const ENTRY = {
  reading: { root: ["pages.a"], "(student)/student": ["pages.teacher", "pages.s"] },
  primary: { root: ["Error"], "(student)/student": ["Reports.r", "TeacherStudents"] },
};
const ROUTES = {
  reading: [{ file: "app/[locale]/(student)/student/read/page.tsx", route: "student/read", kind: "page", layout: "(student)/student" }],
  primary: [{ file: "app/[locale]/(student)/student/home/page.tsx", route: "student/home", kind: "page", layout: "(student)/student" }],
};

const groupsDoc = () => {
  const doc = { revision: REV };
  for (const app of ["reading", "primary"]) {
    doc[app] = { catalogueGroups: [], layouts: {} };
    for (const [id, required] of Object.entries(ENTRY[app])) doc[app].layouts[id] = { chain: id === "root" ? [] : ["root"], required, chainRequired: required, forbidden: [], serverOnly: [], paths: {} };
  }
  return doc;
};

/** Builds a capture. `objects` are the boundary objects; `boundaries` map a layout to an object index. */
const capture = (app, { revision = REV, objects = [CATALOGUE[app]], boundaries = [["root", 0]], rows } = {}) => {
  const base = ROUTES[app].flatMap((r) => LOCALES.map((locale) => ({ locale, file: r.file, route: r.route, kind: r.kind, layout: r.layout, chain: ["root", r.layout], boundaries: boundaries.map(([layout, messages]) => ({ layout, messages })) })));
  return { app, revision, layouts: ["root", "(student)/student"], locales: LOCALES, effective: { en: 0, th: 0 }, objects, rows: rows ?? base };
};

/** A temp folder with groups, scans and original captures. */
function folder(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), "i18n-tooling-"));
  write(dir, "groups.json", groupsDoc());
  for (const app of ["reading", "primary"]) {
    write(dir, `scan-${app}.json`, { revision: REV, routes: ROUTES[app], sites: [] });
    write(dir, `captured-${app}.json`, overrides[app] ?? capture(app));
  }
  return dir;
}

const measure = (dir, ...args) => run("measure.mjs", [...args, "--dir", dir, "--revision", REV]);

describe("measure.mjs", () => {
  it("writes the baseline and prints one report for a clean fixture", () => {
    const dir = folder();
    const a = measure(dir, "--baseline");
    assert.equal(a.code, 0, a.text);
    const first = readFileSync(join(dir, "baseline.json"), "utf8");
    const b = measure(dir, "--baseline");
    assert.equal(b.code, 0, b.text);
    assert.equal(a.out, b.out, "two baseline runs print identical reports");
    assert.equal(readFileSync(join(dir, "baseline.json"), "utf8"), first);
    assert.match(a.out, /Catalogue sizes/);
    assert.match(a.out, /required \(1\): `pages\.a`/);
  });

  it("rejects a stale capture revision", () => {
    const dir = folder({ reading: capture("reading", { revision: "b".repeat(40) }) });
    const r = measure(dir, "--baseline");
    assert.notEqual(r.code, 0);
    assert.match(r.text, /stale capture/);
  });

  it("rejects a missing route case", () => {
    const dir = folder({ primary: capture("primary", { rows: capture("primary").rows.slice(1) }) });
    const r = measure(dir, "--baseline");
    assert.notEqual(r.code, 0);
    assert.match(r.text, /missing case en\|app\/\[locale\]\/\(student\)\/student\/home\/page\.tsx/);
  });

  it("rejects a duplicate row", () => {
    const rows = capture("reading").rows;
    const dir = folder({ reading: capture("reading", { rows: [...rows, rows[0]] }) });
    const r = measure(dir, "--baseline");
    assert.notEqual(r.code, 0);
    assert.match(r.text, /duplicate row/);
  });

  it("rejects an empty inventory", () => {
    const dir = folder({ reading: capture("reading", { objects: [] }) });
    const r = measure(dir, "--baseline");
    assert.notEqual(r.code, 0);
    assert.match(r.text, /empty inventory/);
  });

  it("passes the projected checks on a clean fixture and keeps T-1 and T-2", () => {
    const dir = folder();
    assert.equal(measure(dir, "--baseline").code, 0);
    const g = measure(dir, "--assert-groups", "--projected");
    assert.equal(g.code, 0, g.text);
    assert.match(g.out, /exact groups/);
    const c = measure(dir, "--compare", "--projected");
    assert.equal(c.code, 0, c.text);
    assert.match(c.out, /T-3 holds/);
  });

  it("passes the exact split boundaries and rejects a forbidden path in a student boundary", () => {
    const clean = {
      reading: capture("reading", { objects: [CATALOGUE.reading, { pages: { a: { x: "1" } } }, { pages: { s: { y: "2" }, teacher: { AssignmentPage: { t: "3" } } } }], boundaries: [["root", 1], ["(student)/student", 2]] }),
      primary: capture("primary", { objects: [CATALOGUE.primary, { Error: { e: "1" } }, { Reports: { r: { a: "2" } }, TeacherStudents: { t: "3" } }], boundaries: [["root", 1], ["(student)/student", 2]] }),
    };
    const dir = folder(clean);
    const ok = measure(dir, "--assert-groups");
    assert.equal(ok.code, 0, ok.text);
    for (const [app, extra] of [["reading", { pages: { s: { y: "2" }, teacher: { AssignmentPage: { t: "3" }, Other: { o: "4" } } } }], ["primary", { Reports: { r: { a: "2" } }, TeacherStudents: { t: "3" }, TeacherOther: { o: "4" } }]]) {
      const bad = structuredClone(clean);
      bad[app].objects[2] = extra;
      const r = measure(folder(bad), "--assert-groups");
      assert.notEqual(r.code, 0, `${app} accepted a forbidden sibling`);
      assert.match(r.text, /forbidden path/);
    }
  });

  it("fails the projected check when a student boundary lacks the named exception", () => {
    const dir = folder();
    const groups = groupsDoc();
    groups.reading.layouts["(student)/student"].required = ["pages.s"];
    write(dir, "groups.json", groups);
    const r = measure(dir, "--assert-groups", "--projected");
    assert.notEqual(r.code, 0);
    assert.match(r.text, /named exception pages\.teacher\.AssignmentPage is absent/);
  });

  it("fails --compare when one route grows by one raw byte, and passes when nothing grows", () => {
    const dir = folder();
    assert.equal(measure(dir, "--baseline").code, 0);
    const same = measure(dir, "--compare");
    assert.equal(same.code, 0, same.text);
    const grown = structuredClone(CATALOGUE.reading);
    grown.pages.a.x = "11";
    write(dir, "captured-reading.json", capture("reading", { objects: [grown] }));
    const r = measure(dir, "--compare");
    assert.notEqual(r.code, 0);
    assert.match(r.text, /T-3 reading en\|.*grows \(raw \d+ -> \d+/);
  });
});

/** A valid stored row for one table entry. */
const goodRow = (e) => ({ case: e.hook, app: e.app, revision: REV, command: `I18N_MUTATION=${e.hook} cmd`, exit: 1, assertion: { title: e.title, status: "failed" }, otherFailed: [], suiteError: false, unmutated: { exit: 0, status: "passed" } });
const table = (app) => JSON.parse(run("mutations.mjs", ["--list", app]).out);

describe("mutations.mjs --check", () => {
  const withRows = (app, edit) => {
    const dir = mkdtempSync(join(tmpdir(), "i18n-mutations-"));
    const rows = table(app).map(goodRow);
    edit?.(rows);
    write(dir, `mutations-${app}.json`, { app, rows });
    return run("mutations.mjs", ["--check", app, "--dir", dir, "--revision", REV]);
  };

  it("lists the rows of each app from the plan table", () => {
    assert.equal(table("reading").length, 19);
    assert.equal(table("primary").length, 18);
  });

  it("passes when every row is valid", () => {
    for (const app of ["reading", "primary"]) {
      const r = withRows(app);
      assert.equal(r.code, 0, r.text);
    }
  });

  it("rejects a report where the named title passed", () => {
    const r = withRows("reading", (rows) => { rows[0].assertion.status = "passed"; rows[0].exit = 0; });
    assert.notEqual(r.code, 0);
    assert.match(r.text, /has status passed, not failed/);
  });

  it("rejects a report where another title failed", () => {
    const r = withRows("reading", (rows) => { rows[1].assertion = { title: "some other title", status: "failed" }; rows[1].otherFailed = ["some other title"]; });
    assert.notEqual(r.code, 0);
    assert.match(r.text, /differs from|unrelated failures/);
  });

  it("rejects a report with a suite-level error", () => {
    const r = withRows("primary", (rows) => { rows[2].suiteError = true; });
    assert.notEqual(r.code, 0);
    assert.match(r.text, /suite failed to run/);
  });

  it("rejects a row at another revision", () => {
    const r = withRows("reading", (rows) => { rows[3].revision = "c".repeat(40); });
    assert.notEqual(r.code, 0);
    assert.match(r.text, /row revision/);
  });

  it("rejects a missing row and a row whose unmutated run did not pass", () => {
    const missing = withRows("reading", (rows) => { rows.pop(); });
    assert.notEqual(missing.code, 0);
    assert.match(missing.text, /missing row/);
    const unmutated = withRows("primary", (rows) => { rows[0].unmutated = { exit: 1, status: "failed" }; });
    assert.notEqual(unmutated.code, 0);
    assert.match(unmutated.text, /unmutated run did not pass/);
  });
});

describe("mutations.mjs --run", () => {
  /** A stand-in for the app command. FAKE_MODE chooses what the mutated run reports. */
  const RUNNER = `
import { writeFileSync } from "node:fs";
const [app, out, title] = process.argv.slice(2);
const mode = process.env.FAKE_MODE ?? "ok";
const named = "matches every layout entry exactly";
const result = (t, status) => ({ title: t, status });
let report;
let code = 0;
if (!title) {
  report = { numRuntimeErrorTestSuites: 0, testResults: [{ status: mode === "normal-fails" ? "failed" : "passed", assertionResults: [result(named, mode === "normal-fails" ? "failed" : "passed"), result("another", "passed")] }] };
  code = mode === "normal-fails" ? 1 : 0;
} else if (process.env.I18N_MUTATION) {
  const status = mode === "passed" ? "passed" : "failed";
  const t = mode === "wrong-title" ? "another" : named;
  report = { numRuntimeErrorTestSuites: mode === "suite-error" ? 1 : 0, testResults: mode === "suite-error" ? [{ status: "failed", assertionResults: [] }] : [{ status, assertionResults: [result(t, status)] }] };
  code = mode === "passed" ? 0 : 1;
} else {
  report = { testResults: [{ status: "passed", assertionResults: [result(named, "passed")] }] };
}
writeFileSync(out, JSON.stringify(report));
process.exit(code);
`;
  const go = (mode) => {
    const dir = mkdtempSync(join(tmpdir(), "i18n-run-"));
    write(dir, "runner.mjs", RUNNER);
    const r = run("mutations.mjs", ["--run", "reading", "entry", "--dir", dir, "--revision", REV], { MUTATIONS_RUNNER: join(dir, "runner.mjs"), FAKE_MODE: mode });
    return { ...r, dir };
  };

  it("records a valid row when the named title fails only under the hook", () => {
    const r = go("ok");
    assert.equal(r.code, 0, r.text);
    const row = JSON.parse(readFileSync(join(r.dir, "mutations-reading.json"), "utf8")).rows[0];
    assert.equal(row.case, "entry");
    assert.deepEqual(row.assertion, { title: "matches every layout entry exactly", status: "failed" });
    assert.equal(row.revision, REV);
  });

  it("refuses false evidence: the title passed, another title failed, a suite error, or the normal suite failed", () => {
    for (const [mode, reason] of [["passed", /has status passed/], ["wrong-title", /no result for|differs from/], ["suite-error", /suite failed to run/], ["normal-fails", /normal suite did not pass/]]) {
      const r = go(mode);
      assert.notEqual(r.code, 0, `${mode} was accepted`);
      assert.match(r.text, reason, mode);
    }
  });
});

describe("inventory.mjs --check-walk", () => {
  const scans = { reading: { routes: [...ROUTES.reading, { file: "app/[locale]/(auth)/auth/signin/page.tsx", route: "auth/signin", kind: "page", layout: "(auth)/auth" }], sites: [] }, primary: { routes: [...ROUTES.primary, { file: "app/[locale]/unauthorized/page.tsx", route: "unauthorized", kind: "page", layout: "root" }, { file: "app/[locale]/b/[book]/[n]/page.tsx", route: "b/[book]/[n]", kind: "page", layout: "root" }], sites: [] } };
  const setup = () => {
    const dir = mkdtempSync(join(tmpdir(), "i18n-walk-"));
    for (const app of ["reading", "primary"]) write(dir, `scan-${app}.json`, scans[app]);
    const w = run("inventory.mjs", ["--write-walk", "--dir", dir]);
    assert.equal(w.code, 0, w.text);
    return dir;
  };
  const ids = (dir) => [...readFileSync(join(dir, "walk-fixtures.md"), "utf8").matchAll(/^\| `([a-z]+:[^`]+)` \|/gm)].map((m) => m[1]);
  const walk = (dir, { sha = () => REV, outcome = () => "pass", skip = () => false } = {}) => {
    const rows = ["| Case | Locale | Candidate | Revision URL | Fixture | Outcome |", "|---|---|---|---|---|---|"];
    for (const id of ids(dir)) for (const l of ["en", "th", "cn", "tw", "vi"]) {
      if (skip(id, l)) continue;
      rows.push(`| \`${id}\` | ${l} | ${sha(id, l)} | https://pa-${REV.slice(0, 7)}---x.run.app | fixture-1 | ${outcome(id, l)} |`);
    }
    write(dir, "walk.md", `${rows.join("\n")}\n`);
  };
  const check = (dir, extra = []) => run("inventory.mjs", ["--check-walk", "--dir", dir, ...extra]);

  it("generates a matrix with the FR-5 route set", () => {
    const dir = setup();
    assert.deepEqual(ids(dir), ["reading:[unknown]", "reading:auth/signin", "reading:student/read", "primary:[unknown]", "primary:b/[book]/[n]", "primary:student/home", "primary:unauthorized"]);
    assert.doesNotMatch(readFileSync(join(dir, "walk-fixtures.md"), "utf8"), /password|secret/i);
  });

  it("fails an incomplete fixture matrix with a missing-case reason", () => {
    const dir = setup();
    walk(dir);
    const full = readFileSync(join(dir, "walk-fixtures.md"), "utf8");
    write(dir, "incomplete.md", full.split("\n").filter((l) => !l.startsWith("| `reading:student/read`")).join("\n"));
    const r = check(dir, ["--fixtures", join(dir, "incomplete.md")]);
    assert.notEqual(r.code, 0);
    assert.match(r.text, /missing case reading:student\/read in the fixture matrix/);
  });

  it("passes a full matrix with a pass for each case and locale at one candidate", () => {
    const dir = setup();
    walk(dir);
    const r = check(dir);
    assert.equal(r.code, 0, r.text);
  });

  describe("candidate SHAs", () => {
    const CAND = "c".repeat(40);
    const THIRD = "e".repeat(40);
    const proof = (candidate, head) => `Candidate code identity: ${candidate} equals ${head} in apps and packages except packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json (git diff --stat empty)`;
    const twoShas = (id) => (id.startsWith("primary:") ? CAND : REV);
    const withLine = (dir, line) => write(dir, "walk.md", `${readFileSync(join(dir, "walk.md"), "utf8")}\n${line}\n`);

    it("passes one SHA without a proof line", () => {
      const dir = setup();
      walk(dir);
      assert.equal(check(dir).code, 0, check(dir).text);
    });

    it("passes two SHAs when one proof line names the candidate and the tested HEAD", () => {
      const dir = setup();
      walk(dir, { sha: twoShas });
      withLine(dir, proof(CAND, REV));
      const r = check(dir);
      assert.equal(r.code, 0, r.text);
    });

    it("fails two SHAs without a proof line, and with a proof line for another pair", () => {
      const dir = setup();
      walk(dir, { sha: twoShas });
      const none = check(dir);
      assert.notEqual(none.code, 0);
      assert.match(none.text, /more than one candidate SHA/);
      assert.match(none.text, /Candidate code identity/);
      withLine(dir, proof(CAND, THIRD));
      const other = check(dir);
      assert.notEqual(other.code, 0);
      assert.match(other.text, /more than one candidate SHA/);
    });

    it("fails two SHAs when the proof line names the pair in the reverse order", () => {
      const dir = setup();
      walk(dir, { sha: twoShas });
      withLine(dir, proof(REV, CAND));
      const r = check(dir);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /more than one candidate SHA/);
    });

    it("fails three SHAs even with a proof line", () => {
      const dir = setup();
      walk(dir, { sha: (id) => (id.startsWith("primary:") ? CAND : id === "reading:student/read" ? THIRD : REV) });
      withLine(dir, proof(CAND, REV));
      const r = check(dir);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /more than two candidate SHAs/);
    });
  });

  describe("covered rows", () => {
    const TITLE = "renders the route chain of a fixture";
    const suites = (dir, providers = `describe("x", () => {\n  it("${TITLE}", () => {});\n  it.each(["en"])("renders %s", () => {});\n});\n`) => {
      const sd = join(dir, "suites");
      mkdirSync(sd, { recursive: true });
      write(sd, "providers.test.tsx", providers);
      write(sd, "source.test.ts", `it("matches every layout entry exactly", () => {});\n`);
      return sd;
    };
    /** Writes walk.md with the cells up to "Redirect match" (the 11th cell). */
    const record = (dir, outcome, match = () => "yes") => {
      const rows = ["| Case | Locale | Candidate | Revision URL | Fixture | Outcome | URL visited | HTTP | Final URL | Expected redirect | Redirect match |", "|---|---|---|---|---|---|---|---|---|---|---|"];
      for (const id of ids(dir)) for (const l of ["en", "th", "cn", "tw", "vi"]) {
        rows.push(`| \`${id}\` | ${l} | ${REV} | https://pa-${REV.slice(0, 7)}---x.run.app | fixture-1 | ${outcome(id, l)} | u | 307 | f | signed out: redirect to /${l}/auth/signin | ${match(id, l)} |`);
      }
      write(dir, "walk.md", `${rows.join("\n")}\n`);
    };
    const auth = (id) => id === "primary:student/home";
    const covered = (title) => (id) => (auth(id) ? `covered: jsdom ${title}` : "pass");

    it("accepts a covered Primary row with exact titles and a matched redirect", () => {
      const dir = setup();
      record(dir, covered(`${TITLE} + matches every layout entry exactly`));
      const r = check(dir, ["--suites", suites(dir)]);
      assert.equal(r.code, 0, r.text);
    });

    it("fails a covered row with a title that is not in the suites", () => {
      const dir = setup();
      record(dir, covered(`${TITLE} + an invented title`));
      const r = check(dir, ["--suites", suites(dir)]);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /covered title "an invented title" is not a test title/);
    });

    it("fails a covered row without a matched redirect", () => {
      const dir = setup();
      record(dir, covered(TITLE), (id) => (auth(id) ? "no" : "yes"));
      const r = check(dir, ["--suites", suites(dir)]);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /needs a matched signed-out redirect/);
    });

    it("accepts a real it(...) title and a title with an escaped quote", () => {
      const dir = setup();
      record(dir, covered("a title with \" a quote + a single 'quoted' title"));
      const sd = suites(dir, `it("a title with \\" a quote", () => {});\nit('a single \\'quoted\\' title', () => {});\n`);
      const r = check(dir, ["--suites", sd]);
      assert.equal(r.code, 0, r.text);
    });

    for (const [name, providers] of [
      ["a line comment", `// it("ghost", () => {});\n`],
      ["a block comment", `/* it("ghost", () => {}); */\n`],
      ["a single-quoted string", `const x = 'it("ghost", () => {})';\n`],
      ["a double-quoted string", `const x = "it('ghost', () => {})";\n`],
      ["a template literal", "const x = `it(\"ghost\", () => {})`;\n"],
      ["an it.skip call", `it.skip("ghost", () => {});\n`],
      ["an it.todo call", `it.todo("ghost");\n`],
      ["a describe title", `describe("ghost", () => {});\n`],
    ]) {
      it(`fails a covered title that appears only in ${name}`, () => {
        const dir = setup();
        record(dir, covered("ghost"));
        const r = check(dir, ["--suites", suites(dir, providers)]);
        assert.notEqual(r.code, 0);
        assert.match(r.text, /covered title "ghost" is not a test title/);
      });
    }

    for (const [name, providers, expectOk] of [
      ["an it() in a function that nothing calls", `function neverCalled() { it("ghost", () => {}); }\n`, false],
      ["an it() in an arrow function that nothing calls", `const neverRun = () => { it("ghost", () => {}); };\n`, false],
      ["an it() in a nested function inside a function that nothing calls", `function outer() { function inner() { it("ghost", () => {}); } inner(); }\n`, false],
      ["an it() in a function that only an uncalled function calls (transitive)", `function outer() { inner(); }\nfunction inner() { it("ghost", () => {}); }\n`, false],
      ["an it() at the end of a chain of calls whose root is never called", `function a() { b(); }\nfunction b() { c(); }\nfunction c() { it("ghost", () => {}); }\n`, false],
      ["an it() called from a template literal in an uncalled function", "function outer() { const s = `${f()}`; }\nfunction f() { it(\"ghost\", () => {}); }\n", false],
      ["an it() in a recursive-only function", `function register() { it("ghost", () => {}); register(); }\n`, false],
      ["an it() in mutually recursive functions nobody calls from outside", `function a() { b(); }\nfunction b() { a(); it("ghost", () => {}); }\n`, false],
      ["an it() in a function whose name only a shadowing local variable calls", `function register() { it("ghost", () => {}); }\nfunction other() { const register = () => {}; register(); }\nother();\n`, false],
      ["an it() in a function whose name only a shadowing parameter calls", `function register() { it("ghost", () => {}); }\nfunction other(register) { register(); }\nother(() => {});\n`, false],
      ["an it() in a describe.skip callback", `describe.skip("group", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in a describe.todo callback", `describe.todo("group", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in an xdescribe callback", `xdescribe("group", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in a describe.skip.each callback", `describe.skip.each([1])("group %s", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in a describe.skipIf(true) callback", `describe.skipIf(true)("group", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in a class method the file calls (a recorded conservative rejection)", `class Suite { register() { it("ghost", () => {}); } }\nnew Suite().register();\n`, false],
      ["an it() at the end of a chain whose root the file calls from the top level", `function a() { b(); }\nfunction b() { c(); }\nfunction c() { it("ghost", () => {}); }\na();\n`, true],
      ["an it() in a recursive function that the file also calls from the top level", `function register(n) { it("ghost", () => {}); if (n > 0) register(n - 1); }\nregister(0);\n`, true],
      ["an it() in a function called before its declaration", `register();\nfunction register() { it("ghost", () => {}); }\n`, true],
      ["an it() in a named function passed by name as a callback", `function register() { it("ghost", () => {}); }\n[1].forEach(register);\n`, true],
      ["a function called only in an it.skip callback", `function register() { it("ghost", () => {}); }\nit.skip("real", () => { register(); });\n`, false],
      ["a function called only in a test.skip callback", `function register() { it("ghost", () => {}); }\ntest.skip("real", () => { register(); });\n`, false],
      ["a function called only in an it.todo callback", `function register() { it("ghost", () => {}); }\nit.todo("real", () => { register(); });\n`, false],
      ["a function called only in a test.todo callback", `function register() { it("ghost", () => {}); }\ntest.todo("real", () => { register(); });\n`, false],
      ["a function called only in an xit callback", `function register() { it("ghost", () => {}); }\nxit("real", () => { register(); });\n`, false],
      ["a function called only in an xtest callback", `function register() { it("ghost", () => {}); }\nxtest("real", () => { register(); });\n`, false],
      ["an it() declared inside an it.skip callback", `it.skip("real", () => { it("ghost", () => {}); });\n`, false],
      ["a function called only in an it.skip.each callback", `function register() { it("ghost", () => {}); }\nit.skip.each([1])("real %s", () => { register(); });\n`, false],
      ["a function called only in a test.skip.each callback", `function register() { it("ghost", () => {}); }\ntest.skip.each([1])("real %s", () => { register(); });\n`, false],
      ["a named function passed directly to it.skip", `function register() { it("ghost", () => {}); }\nit.skip("real", register);\n`, false],
      ["a function called only in an it.skipIf(true) callback", `function register() { it("ghost", () => {}); }\nit.skipIf(true)("real", () => { register(); });\n`, false],
      ["a function called only in a test.runIf(false) callback", `function register() { it("ghost", () => {}); }\ntest.runIf(false)("real", () => { register(); });\n`, false],
      ["an it() nested inside a normal it() callback", `it("real", () => { it("ghost", () => {}); });\n`, false],
      ["a function called only inside a normal it() callback", `function register() { it("ghost", () => {}); }\nit("real", () => { register(); });\n`, false],
      ["a normal top-level it()", `it("ghost", () => {});\n`, true],
      ["an it.only() and a test.only()", `it.only("ghost", () => {});\n`, true],
      ["a function called from a describe.only callback", `function register() { it("ghost", () => {}); }\ndescribe.only("group", () => { register(); });\n`, true],
      ["an it() in a beforeEach callback", `beforeEach(() => { it("ghost", () => {}); });\n`, false],
      ["an it() in a beforeAll callback", `beforeAll(() => { it("ghost", () => {}); });\n`, false],
      ["an it() in an afterEach callback", `afterEach(() => { it("ghost", () => {}); });\n`, false],
      ["an it() in an afterAll callback", `afterAll(() => { it("ghost", () => {}); });\n`, false],
      ["a function called only inside a beforeEach hook", `function register() { it("ghost", () => {}); }\nbeforeEach(() => { register(); });\n`, false],
      ["a named function passed directly to beforeEach", `function register() { it("ghost", () => {}); }\nbeforeEach(register);\n`, false],
      ["an it() in an it.concurrent callback", `it.concurrent("real", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in an it.fails callback", `it.fails("real", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in an it.skipIf(false) callback", `it.skipIf(false)("real", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in an it.runIf(true) callback", `it.runIf(true)("real", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in a parenthesized (it)(...) callback", `(it)("real", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in a (0, it)(...) callback", `(0, it)("real", () => { it("ghost", () => {}); });\n`, false],
      ["an it() in a bench callback", `bench("real", () => { it("ghost", () => {}); });\n`, false],
      ["a counted it.concurrent title", `it.concurrent("ghost", () => {});\n`, true],
      ["a counted it.fails title", `it.fails("ghost", () => {});\n`, true],
      ["a counted it.skipIf(false) title", `it.skipIf(false)("ghost", () => {});\n`, true],
      ["a counted it.runIf(true) title", `it.runIf(true)("ghost", () => {});\n`, true],
      ["a counted parenthesized (it)(...) title", `(it)("ghost", () => {});\n`, true],
      ["a counted (0, it)(...) title", `(0, it)("ghost", () => {});\n`, true],
      ["an it() in a describe.only callback", `describe.only("group", () => { it("ghost", () => {}); });\n`, true],
      ["an it() in a describe.each callback", `describe.each([1])("group %s", () => { it("ghost", () => {}); });\n`, true],
      ["an it() in a describe.skipIf(false) callback", `describe.skipIf(false)("group", () => { it("ghost", () => {}); });\n`, true],
      ["an it() in a named function that the file calls by name", `function register() { it("ghost", () => {}); }\nregister();\n`, true],
      ["an it() in a const arrow that the file calls by name", `const register = () => { it("ghost", () => {}); };\nregister();\n`, true],
      ["an it() in an IIFE", `(function () { it("ghost", () => {}); })();\n(() => { it("ghost", () => {}); })();\n`, true],
      ["an it() in a describe callback", `describe("group", () => { it("ghost", () => {}); });\n`, true],
      ["an it() in a forEach callback", `["a"].forEach(() => { it("ghost", () => {}); });\n`, true],
      ["an it() in a loop with no function around it", `for (const x of [1]) { it("ghost", () => {}); }\nif (true) { test("ghost", () => {}); }\n`, true],
    ]) {
      it(`${expectOk ? "accepts" : "fails"} a covered title from ${name}`, () => {
        const dir = setup();
        record(dir, covered("ghost"));
        const r = check(dir, ["--suites", suites(dir, providers)]);
        if (expectOk) assert.equal(r.code, 0, r.text);
        else {
          assert.notEqual(r.code, 0);
          assert.match(r.text, /covered title "ghost" is not a test title/);
        }
      });
    }

    it("fails a redirect match that only starts with yes", () => {
      const dir = setup();
      record(dir, covered(TITLE), (id) => (auth(id) ? "yes but mismatched final URL" : "yes"));
      const r = check(dir, ["--suites", suites(dir)]);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /needs a matched signed-out redirect/);
    });

    it("accepts the redirect match in another case and with spaces", () => {
      const dir = setup();
      record(dir, covered(TITLE), (id) => (auth(id) ? " Matched " : "yes"));
      const r = check(dir, ["--suites", suites(dir)]);
      assert.equal(r.code, 0, r.text);
    });

    it("fails a covered Reading row", () => {
      const dir = setup();
      record(dir, (id) => (id === "reading:student/read" ? `covered: jsdom ${TITLE}` : "pass"));
      const r = check(dir, ["--suites", suites(dir)]);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /reading:student\/read in en: a covered outcome is allowed only for a Primary row/);
    });

    it("still fails a blocked row", () => {
      const dir = setup();
      record(dir, (id) => (auth(id) ? "blocked: no QA credential" : "pass"));
      const r = check(dir, ["--suites", suites(dir)]);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /outcome "blocked: no QA credential", not pass/);
    });
  });

  describe("screenshots", () => {
    const record = (dir, shot) => {
      const rows = ["| Case | Locale | Candidate | Revision URL | Fixture | Outcome | Screenshot |", "|---|---|---|---|---|---|---|"];
      for (const id of ids(dir)) for (const l of ["en", "th", "cn", "tw", "vi"]) {
        rows.push(`| \`${id}\` | ${l} | ${REV} | https://pa-${REV.slice(0, 7)}---x.run.app | fixture-1 | pass | ${shot(id, l)} |`);
      }
      write(dir, "walk.md", `${rows.join("\n")}\n`);
    };

    it("passes when every row has a screenshot path", () => {
      const dir = setup();
      record(dir, () => "/tmp/opencode/shot.png");
      assert.equal(check(dir).code, 0, check(dir).text);
    });

    it("fails a pass row with an empty or dash screenshot cell when the column exists", () => {
      const dir = setup();
      record(dir, (id, l) => (id === "reading:student/read" && l === "th" ? "" : "/tmp/opencode/shot.png"));
      const empty = check(dir);
      assert.notEqual(empty.code, 0);
      assert.match(empty.text, /reading:student\/read in th: no screenshot/);
      record(dir, (id, l) => (id === "primary:student/home" && l === "en" ? "-" : "/tmp/opencode/shot.png"));
      assert.match(check(dir).text, /primary:student\/home in en: no screenshot/);
    });

    it("fails the text jsdom as the screenshot of a pass row", () => {
      const dir = setup();
      record(dir, (id, l) => (id === "primary:student/home" && l === "en" ? "jsdom" : "/tmp/opencode/shot.png"));
      const r = check(dir);
      assert.notEqual(r.code, 0);
      assert.match(r.text, /primary:student\/home in en: the screenshot "jsdom" is valid only for a covered row/);
    });

    it("accepts the text jsdom as the screenshot of a covered row", () => {
      const dir = setup();
      const sd = join(dir, "suites");
      mkdirSync(sd, { recursive: true });
      write(sd, "providers.test.tsx", `it("a real title", () => {});\n`);
      const rows = ["| Case | Locale | Candidate | Revision URL | Fixture | Outcome | URL | HTTP | Final | Expected | Redirect match | Screenshot |", "|---|---|---|---|---|---|---|---|---|---|---|---|"];
      for (const id of ids(dir)) for (const l of ["en", "th", "cn", "tw", "vi"]) {
        const covered = id === "primary:student/home";
        rows.push(`| \`${id}\` | ${l} | ${REV} | https://pa-${REV.slice(0, 7)}---x.run.app | fixture-1 | ${covered ? "covered: jsdom a real title" : "pass"} | u | 307 | f | e | yes | ${covered ? "jsdom" : "/tmp/opencode/shot.png"} |`);
      }
      write(dir, "walk.md", `${rows.join("\n")}\n`);
      const r = check(dir, ["--suites", sd]);
      assert.equal(r.code, 0, r.text);
    });
  });

  it("fails a revision mismatch, a missing locale, a failed case and an empty record", () => {
    const dir = setup();
    walk(dir, { sha: (id) => (id === "reading:student/read" ? "d".repeat(40) : REV) });
    assert.match(check(dir).text, /more than one candidate SHA/);
    walk(dir, { skip: (id, l) => id === "primary:student/home" && l === "vi" });
    assert.match(check(dir).text, /walk\.md lacks primary:student\/home in vi/);
    walk(dir, { outcome: (id, l) => (id === "reading:auth/signin" && l === "th" ? "fail" : "pass") });
    assert.match(check(dir).text, /outcome "fail", not pass/);
    write(dir, "walk.md", "");
    assert.match(check(dir).text, /holds no case rows/);
    assert.notEqual(check(dir).code, 0);
  });
});
