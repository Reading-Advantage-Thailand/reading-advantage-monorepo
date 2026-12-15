#!/usr/bin/env node
/**
 * Mutation runner of track reading_mem_i18n_namespaces_20260918 (plan "Mutation checks", strategy section 7).
 *
 *   node mutations.mjs --run <reading|primary> <hook>   run one row and record it in mutations-<app>.json
 *   node mutations.mjs --check <reading|primary>        require a valid row for every hook of the app
 *   node mutations.mjs --list <reading|primary>         print the rows of the app as JSON
 *
 * `--run` runs the normal app suite first (no `I18N_MUTATION`) and requires exit 0 with the named title
 * passed. It then runs the same suite command with `I18N_MUTATION=<hook>` and `-t <exact title>`. It reads the
 * JSON reporter output. A row is valid only when the named title has status "failed", no other title failed,
 * and no suite failed to run. A nonzero exit alone is not evidence. Run the apps' commands only through
 * `heavy-run.sh`. Options for tests: `--dir <folder>` (default: this folder), `--revision <sha>` (default: git
 * HEAD) and the `MUTATIONS_RUNNER` environment variable (a script that stands in for the app command).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "../../..");
const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const DIR = option("--dir") ?? HERE;

/** [app, hook, exact title]. The plan table and strategy section 7 define these rows. */
const TABLE = [
  ["reading", "gap", "matches the control on recorded locale gaps"],
  ["reading", "conflict", "rejects conflicting leaves"],
  ["reading", "entry", "matches every layout entry exactly"],
  ["reading", "pathname", "selects by layout id, not by pathname"],
  ["reading", "dynamic", "covers both rating scopes"],
  ["reading", "full", "excludes other teacher paths"],
  ["reading", "map", "covers student prefixes"],
  ["reading", "methods", "finds raw and rich paths"],
  ["reading", "partition", "reconstructs the locale"],
  ["reading", "root", "keeps root needs exact"],
  ["reading", "server", "excludes server translations"],
  ["reading", "staff", "keeps the staff assignment child"],
  ["reading", "unknown", "rejects unknown scopes"],
  ["reading", "unscoped", "finds sign-in keys"],
  ["reading", "variable", "resolves variable scopes"],
  ["reading", "chain", "matches the exact route subset"],
  ["reading", "control", "matches the full catalogue"],
  ["reading", "merge", "retains parent siblings"],
  ["reading", "probe", "identifies the lesson route and prefix"],
  ["primary", "gap", "matches the control on recorded locale gaps"],
  ["primary", "conflict", "rejects conflicting leaves"],
  ["primary", "entry", "matches every layout entry exactly"],
  ["primary", "pathname", "selects by layout id, not by pathname"],
  ["primary", "audience", "keeps both report audiences"],
  ["primary", "dynamic", "covers both cloze scopes"],
  ["primary", "full", "requires explicit root messages"],
  ["primary", "map", "excludes admin groups"],
  ["primary", "partition", "reconstructs the locale"],
  ["primary", "server", "excludes server translations"],
  ["primary", "unknown", "rejects unknown scopes"],
  ["primary", "unscoped", "finds the unscoped game translator"],
  ["primary", "chain", "matches the exact route subset"],
  ["primary", "control", "matches the full catalogue"],
  ["primary", "fallback", "keeps English public labels"],
  ["primary", "merge", "renders inherited errors"],
  ["primary", "probe", "identifies the route and game branch"],
  ["primary", "raw", "resolves raw rewards"],
].map(([app, hook, title]) => ({ app, hook, title }));

const fail = (...lines) => {
  console.error(lines.filter(Boolean).join("\n"));
  process.exit(1);
};
const revisionNow = () => option("--revision") ?? execFileSync("git", ["rev-parse", "HEAD"], { cwd: HERE }).toString().trim();
const fileOf = (app) => join(DIR, `mutations-${app}.json`);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Builds the app test command.
 * @param app The app name.
 * @param out The JSON report file.
 * @param title Exact test title for a targeted run, or undefined for the whole suite.
 * @returns The program, its arguments and a display string.
 */
function commandFor(app, out, title) {
  if (process.env.MUTATIONS_RUNNER) return { cmd: process.execPath, args: [process.env.MUTATIONS_RUNNER, app, out, ...(title ? [title] : [])], text: `runner ${app}${title ? ` -t ${title}` : ""}` };
  const target = title ? ["-t", escapeRegex(title)] : [];
  const args = app === "reading"
    ? ["--dir", "apps/reading-advantage", "exec", "jest", "--runInBand", "i18n-namespaces", ...target, "--json", `--outputFile=${out}`]
    : ["--dir", "apps/primary-advantage", "exec", "vitest", "run", "i18n-namespaces", ...target, "--reporter=json", `--outputFile=${out}`];
  return { cmd: "pnpm", args, text: `pnpm ${args.map((a) => (a === out || a.endsWith(out) ? a.replace(out, "<report>") : a)).join(" ")}` };
}

/** Summarizes a Jest or Vitest JSON report: the named title, other failures and suites that did not run. */
function summarize(report, title) {
  const results = report.testResults ?? [];
  const assertions = results.flatMap((r) => r.assertionResults ?? []);
  const named = assertions.filter((a) => a.title === title);
  const otherFailed = assertions.filter((a) => a.status === "failed" && a.title !== title).map((a) => a.title);
  const suiteError = (report.numRuntimeErrorTestSuites ?? 0) > 0 || results.some((r) => r.status === "failed" && !(r.assertionResults ?? []).length);
  return { named, otherFailed, suiteError };
}

function runOnce(app, out, title, env) {
  const { cmd, args: argv, text } = commandFor(app, out, title);
  const res = spawnSync(cmd, argv, { cwd: REPO, env, stdio: ["ignore", "inherit", "inherit"] });
  const report = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null;
  return { exit: res.status ?? 1, report, text };
}

function run(app, hook) {
  const entry = TABLE.find((t) => t.app === app && t.hook === hook);
  if (!entry) fail(`unknown mutation row ${app} ${hook}`);
  const scratch = mkdtempSync(join(tmpdir(), "i18n-mutation-"));
  const base = { ...process.env };
  delete base.I18N_MUTATION;
  const normal = runOnce(app, join(scratch, "normal.json"), undefined, base);
  const normalSummary = normal.report ? summarize(normal.report, entry.title) : { named: [], otherFailed: [], suiteError: true };
  const unmutated = { exit: normal.exit, status: normalSummary.named.length === 1 ? normalSummary.named[0].status : normalSummary.named.length ? "duplicate" : "missing" };
  if (unmutated.exit !== 0 || unmutated.status !== "passed") fail(`the normal suite did not pass the title "${entry.title}" (exit ${unmutated.exit}, title ${unmutated.status}); no row recorded`);
  const mutated = runOnce(app, join(scratch, "mutated.json"), entry.title, { ...base, I18N_MUTATION: hook });
  const sum = mutated.report ? summarize(mutated.report, entry.title) : { named: [], otherFailed: [], suiteError: true };
  const row = {
    case: hook,
    app,
    revision: revisionNow(),
    command: `I18N_MUTATION=${hook} ${mutated.text}`,
    exit: mutated.exit,
    assertion: sum.named.length === 1 ? { title: sum.named[0].title, status: sum.named[0].status } : null,
    otherFailed: sum.otherFailed,
    suiteError: sum.suiteError || !mutated.report,
    unmutated,
  };
  const file = fileOf(app);
  const doc = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { app, rows: [] };
  doc.rows = [...doc.rows.filter((r) => r.case !== hook), row].sort((a, b) => a.case.localeCompare(b.case));
  writeFileSync(file, `${JSON.stringify(doc, null, 1)}\n`);
  const why = rowProblems(row, entry, row.revision);
  if (why.length) fail(`mutation ${app} ${hook} is not valid evidence:`, ...why.map((w) => `  - ${w}`));
  console.log(`mutation ${app} ${hook}: "${entry.title}" failed under the hook and passed unmutated (revision ${row.revision})`);
}

/** Lists why a stored row is not valid evidence. An empty list means the row is valid. */
function rowProblems(row, entry, revision) {
  const why = [];
  if (row.revision !== revision) why.push(`row revision ${row.revision} differs from ${revision}`);
  if (row.unmutated?.exit !== 0 || row.unmutated?.status !== "passed") why.push(`the unmutated run did not pass the title (exit ${row.unmutated?.exit}, ${row.unmutated?.status})`);
  if (!(typeof row.exit === "number" && row.exit !== 0)) why.push(`the mutated run exited ${row.exit}`);
  if (!row.assertion) why.push(`the report has no result for "${entry.title}"`);
  else if (row.assertion.title !== entry.title) why.push(`the failing title "${row.assertion.title}" differs from "${entry.title}"`);
  else if (row.assertion.status !== "failed") why.push(`the title "${entry.title}" has status ${row.assertion.status}, not failed`);
  if (row.otherFailed?.length) why.push(`unrelated failures: ${row.otherFailed.join("; ")}`);
  if (row.suiteError) why.push("a suite failed to run (setup error, not an assertion)");
  return why;
}

function check(app) {
  const revision = revisionNow();
  const file = fileOf(app);
  if (!existsSync(file)) fail(`missing ${file}: run every row first`);
  const doc = JSON.parse(readFileSync(file, "utf8"));
  const bad = [];
  for (const entry of TABLE.filter((t) => t.app === app)) {
    const rows = doc.rows.filter((r) => r.case === entry.hook);
    if (rows.length === 0) { bad.push(`${app} ${entry.hook}: missing row`); continue; }
    if (rows.length > 1) { bad.push(`${app} ${entry.hook}: duplicate rows`); continue; }
    for (const why of rowProblems(rows[0], entry, revision)) bad.push(`${app} ${entry.hook}: ${why}`);
  }
  for (const r of doc.rows) if (!TABLE.some((t) => t.app === app && t.hook === r.case)) bad.push(`${app} ${r.case}: row has no table entry`);
  if (bad.length) fail("mutation check FAILED", ...bad);
  console.log(`mutation check ok: ${TABLE.filter((t) => t.app === app).length} rows valid for ${app} at ${revision}`);
}

const mode = args[0];
if (mode === "--list" && args[1]) console.log(JSON.stringify(TABLE.filter((t) => t.app === args[1])));
else if (mode === "--run" && args[1] && args[2]) run(args[1], args[2]);
else if (mode === "--check" && args[1]) check(args[1]);
else {
  console.error("usage: node mutations.mjs --run <app> <hook> | --check <app> | --list <app>");
  process.exit(2);
}
