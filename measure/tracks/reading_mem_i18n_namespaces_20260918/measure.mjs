#!/usr/bin/env node
/**
 * Payload measurement of track reading_mem_i18n_namespaces_20260918.
 *
 *   node measure.mjs --baseline                          write baseline.json and print the baseline report
 *   node measure.mjs --assert-groups [--projected] [--app reading|primary]
 *   node measure.mjs --compare [--projected] [--app reading|primary]
 *
 * It reads JSON only: `captured-<app>.json` (written by the app provider tests when `I18N_CAPTURE_DIR` is
 * set), `scan-<app>.json` (the independent route list), `groups.json` and `baseline.json`. It imports no app
 * module. `--projected` builds the boundaries of the planned split from the captured effective catalogues
 * and the expected groups, so the plan can be measured before production code exists.
 * Options for tests: `--dir <folder>` (default: this folder) and `--revision <sha>` (default: git HEAD).
 * Exit 0 means every check passed. Exit 1 lists each failure. Exit 2 is a usage error.
 *
 * Sizes: raw is `Buffer.byteLength(JSON.stringify(value), "utf8")`. Gzip is `gzipSync(json, {level: 9}).length`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const DIR = option("--dir") ?? HERE;
const APPS = ["reading", "primary"];
const TWO_SEGMENT = { reading: ["pages", "components"], primary: ["Article", "Reports", "SentencesPage", "Lesson", "Teacher", "TeacherUi", "TeacherManual"] };
/** Spec T-1 and T-2: the named exceptions and the refinement of a whole group to its permitted children. */
const REFINE = { reading: { "(student)/student": { "pages.teacher": ["pages.teacher.AssignmentPage"] } }, primary: {} };
const EXCLUDED = {
  reading: (path) => ["pages.teacher", "pages.admin", "pages.system", "pages.systemLicense"].some((p) => path === p || path.startsWith(`${p}.`)),
  primary: (path) => /^(Teacher|teacher|Admin|admin|System|system|Public)/.test(path.split(".")[0]),
};
const EXCEPTION = { reading: "pages.teacher.AssignmentPage", primary: "TeacherStudents" };
const isException = (app, path) => path === EXCEPTION[app] || path.startsWith(`${EXCEPTION[app]}.`);
const isStudentChain = (chain) => chain.some((id) => id.startsWith("(student)/"));

const problems = [];
const fail = (...lines) => {
  console.error(lines.filter(Boolean).join("\n"));
  process.exit(1);
};
const failList = (title, list) => fail(title, ...list.slice(0, 40), list.length > 40 ? `... ${list.length - 40} more` : "");
const readJson = (file) => {
  if (!existsSync(file)) fail(`missing file ${file}`);
  return JSON.parse(readFileSync(file, "utf8"));
};

const revisionNow = () => option("--revision") ?? execFileSync("git", ["rev-parse", "HEAD"], { cwd: HERE }).toString().trim();

const sizeOf = (value) => {
  const json = JSON.stringify(value);
  return { raw: Buffer.byteLength(json, "utf8"), gzip: gzipSync(json, { level: 9 }).length };
};
const add = (a, b) => ({ raw: a.raw + b.raw, gzip: a.gzip + b.gzip });
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const fmt = (n) => n.toLocaleString("en-US");

/** Leaf paths of a message tree as a Map from dot path to JSON text. An empty object is one leaf. */
function leaves(tree, at = "", out = new Map()) {
  if (isObject(tree) && Object.keys(tree).length) for (const [k, v] of Object.entries(tree)) leaves(v, at ? `${at}.${k}` : k, out);
  else if (at) out.set(at, JSON.stringify(tree));
  return out;
}

/** The FR-1 groups of a tree: the second segment for the fixed groups, else the first segment. */
function groupsOf(app, tree) {
  const out = [];
  for (const [k, v] of Object.entries(tree)) {
    if (TWO_SEGMENT[app].includes(k) && isObject(v)) for (const sub of Object.keys(v)) out.push(`${k}.${sub}`);
    else out.push(k);
  }
  return out.sort();
}

const groupOf = (app, path) => {
  const seg = path.split(".");
  return TWO_SEGMENT[app].includes(seg[0]) && seg.length > 1 ? `${seg[0]}.${seg[1]}` : seg[0];
};

/** Restricts a catalogue to the given dot paths. It keeps catalogue key order and skips absent paths. */
function select(catalogue, paths) {
  const trie = {};
  for (const p of paths) {
    let node = trie;
    for (const seg of p.split(".")) node = node[seg] ??= {};
    node.$all = true;
  }
  const walk = (value, node) => {
    if (node.$all) return value;
    if (!isObject(value)) return undefined;
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (!node[k] || k === "$all") continue;
      const picked = walk(v, node[k]);
      if (picked !== undefined) out[k] = picked;
    }
    return Object.keys(out).length ? out : undefined;
  };
  return walk(catalogue, trie) ?? {};
}

const mapEq = (a, b) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

/** The entry paths of a layout after the T-1 refinement of its whole group. */
function entryPaths(app, groups, id) {
  const refine = REFINE[app][id] ?? {};
  return groups[app].layouts[id].required.flatMap((g) => refine[g] ?? [g]);
}

function loadApp(app, revision) {
  const cap = readJson(join(DIR, `captured-${app}.json`));
  const scan = readJson(join(DIR, `scan-${app}.json`));
  const groups = readJson(join(DIR, "groups.json"));
  const bad = [];
  if (cap.app !== app) bad.push(`${app}: capture holds app "${cap.app}"`);
  if (cap.revision !== revision) bad.push(`${app}: stale capture: revision ${cap.revision}, checkout ${revision}`);
  if (!cap.objects?.length) bad.push(`${app}: empty inventory: the capture holds no message objects`);
  if (!groups[app]?.layouts || !Object.keys(groups[app].layouts).length) bad.push(`${app}: empty inventory: groups.json holds no layouts`);
  if (!scan.routes?.length) bad.push(`${app}: empty inventory: the scan holds no routes`);
  if (!cap.locales?.length) bad.push(`${app}: empty inventory: the capture lists no locale`);
  for (const locale of cap.locales ?? []) if (cap.effective?.[locale] === undefined || !Object.keys(cap.objects?.[cap.effective[locale]] ?? {}).length) bad.push(`${app}: empty inventory: no effective catalogue for ${locale}`);
  const seen = new Set();
  for (const r of cap.rows ?? []) {
    const key = `${r.locale}|${r.file}`;
    if (seen.has(key)) bad.push(`${app}: duplicate row ${key}`);
    seen.add(key);
    for (const b of r.boundaries) if (!(b.messages in (cap.objects ?? []))) bad.push(`${app}: row ${key} names an unknown message object`);
    for (const id of r.chain) if (!groups[app]?.layouts?.[id]) bad.push(`${app}: row ${key} names layout ${id}, which groups.json lacks`);
  }
  const expected = new Set((scan.routes ?? []).flatMap((r) => (cap.locales ?? []).map((l) => `${l}|${r.file}`)));
  for (const key of [...expected].sort()) if (!seen.has(key)) bad.push(`${app}: missing case ${key}`);
  for (const key of [...seen].sort()) if (!expected.has(key)) bad.push(`${app}: row ${key} is not in the independent route list`);
  if (bad.length) failList(`capture check FAILED for ${app}`, bad);
  return { app, cap, groups };
}

/** Rows with their transmitted boundaries. Projected rows come from the planned split. */
function boundariesOf({ app, cap, groups }, projected) {
  if (!projected) return cap.rows.map((r) => ({ ...r, list: r.boundaries.map((b) => ({ layout: b.layout, value: cap.objects[b.messages] })) }));
  const cache = new Map();
  const entry = (locale, id) => {
    const key = `${locale}|${id}`;
    if (!cache.has(key)) cache.set(key, select(cap.objects[cap.effective[locale]], entryPaths(app, groups, id)));
    return cache.get(key);
  };
  return cap.rows.map((r) => ({ ...r, list: r.chain.map((id) => ({ layout: id, value: entry(r.locale, id) })) }));
}

const sizeCache = new WeakMap();
const objectSize = (value) => {
  if (!sizeCache.has(value)) sizeCache.set(value, sizeOf(value));
  return sizeCache.get(value);
};

const routeTotals = (rows) => {
  const out = {};
  for (const r of rows) {
    const boundaries = r.list.map((b) => ({ layout: b.layout, ...objectSize(b.value) }));
    out[`${r.locale}|${r.file}`] = { ...boundaries.reduce((a, b) => add(a, b), { raw: 0, gzip: 0 }), boundaries };
  }
  return out;
};

function baseline() {
  const revision = revisionNow();
  const out = { revision, node: process.version, zlib: process.versions.zlib, apps: {} };
  const md = ["# Baseline measurement", "", `Capture revision: \`${revision}\`. Node \`${process.version}\`. zlib \`${process.versions.zlib}\`.`, "", "Sizes are bytes of `JSON.stringify` (raw) and of `gzipSync` at level 9 (gzip). Source and effective sizes stay separate. A route total sums the transmitted boundary objects of the original provider chain.", ""];
  for (const app of APPS) {
    const ctx = loadApp(app, revision);
    const { cap, groups } = ctx;
    const totals = routeTotals(boundariesOf(ctx, false));
    const locales = {};
    const groupSizes = {};
    for (const locale of cap.locales) {
      const effective = cap.objects[cap.effective[locale]];
      const source = cap.source ? cap.objects[cap.source[locale]] : effective;
      locales[locale] = { source: sizeOf(source), effective: sizeOf(effective), groupCount: groupsOf(app, effective).length };
      groupSizes[locale] = {};
      for (const g of groupsOf(app, effective)) groupSizes[locale][g] = sizeOf(select(effective, [g]));
    }
    out.apps[app] = { locales, groups: groupSizes, routes: totals };
    md.push(`## ${app === "reading" ? "Reading Advantage" : "Primary Advantage"}`, "", `Routes in the original chain: ${new Set(cap.rows.map((r) => r.file)).size}. Cases (route and locale): ${cap.rows.length}. Provider boundaries per case: ${[...new Set(cap.rows.map((r) => r.boundaries.length))].join(", ")}.`, "");
    md.push("### Catalogue sizes", "", "| Locale | Source raw | Source gzip | Effective raw | Effective gzip | Effective groups |", "|---|---:|---:|---:|---:|---:|");
    for (const l of cap.locales) md.push(`| ${l} | ${fmt(locales[l].source.raw)} | ${fmt(locales[l].source.gzip)} | ${fmt(locales[l].effective.raw)} | ${fmt(locales[l].effective.gzip)} | ${locales[l].groupCount} |`);
    md.push("", cap.source ? "Source is the catalogue file before the public fallback overlay." : "This app has no overlay: the source catalogue is the effective catalogue.", "", "### Boundary totals per locale", "", "| Locale | Cases | Sum raw | Sum gzip | Smallest route raw | Largest route raw |", "|---|---:|---:|---:|---:|---:|");
    for (const l of cap.locales) {
      const mine = Object.entries(totals).filter(([k]) => k.startsWith(`${l}|`)).map(([, v]) => v);
      const sum = mine.reduce((a, b) => add(a, b), { raw: 0, gzip: 0 });
      md.push(`| ${l} | ${mine.length} | ${fmt(sum.raw)} | ${fmt(sum.gzip)} | ${fmt(Math.min(...mine.map((m) => m.raw)))} | ${fmt(Math.max(...mine.map((m) => m.raw)))} |`);
    }
    md.push("", "### Largest effective groups (en)", "", "| Group | Raw | Gzip |", "|---|---:|---:|");
    for (const [g, s] of Object.entries(groupSizes.en ?? {}).sort((a, b) => b[1].raw - a[1].raw || a[0].localeCompare(b[0])).slice(0, 12)) md.push(`| \`${g}\` | ${fmt(s.raw)} | ${fmt(s.gzip)} |`);
    md.push("", "### Groups per layout", "", "Required groups come from the independent scan (entry groups, inherited groups removed). Forbidden groups are the rest of the effective catalogue for the layout chain. `groups.json` holds the same lists.", "");
    for (const [id, l] of Object.entries(groups[app].layouts)) {
      md.push(`- \`${id}\` (chain: ${l.chain.map((c) => `\`${c}\``).join(", ") || "none"})`, `  - required (${l.required.length}): ${l.required.map((g) => `\`${g}\``).join(", ") || "none"}`, `  - forbidden (${l.forbidden.length}): ${l.forbidden.map((g) => `\`${g}\``).join(", ") || "none"}`);
    }
    md.push("");
  }
  writeFileSync(join(DIR, "baseline.json"), `${JSON.stringify(out)}\n`);
  console.log(md.join("\n"));
}

function assertGroups(projected) {
  const revision = revisionNow();
  const lines = [];
  for (const app of option("--app") ? [option("--app")] : APPS) {
    const ctx = loadApp(app, revision);
    const { cap, groups } = ctx;
    let cases = 0;
    let studentCases = 0;
    for (const r of boundariesOf(ctx, projected)) {
      cases++;
      const catalogue = cap.objects[cap.effective[r.locale]];
      const at = `${app} ${r.locale} ${r.route} (${r.file})`;
      if (r.list.length !== r.chain.length) problems.push(`${at}: ${r.list.length} boundaries for a chain of ${r.chain.length}`);
      const union = new Map();
      r.list.forEach((b, i) => {
        const id = r.chain[i];
        const want = leaves(select(catalogue, entryPaths(app, groups, id)));
        const got = leaves(b.value);
        if (!mapEq(want, got)) {
          const missing = [...want.keys()].filter((k) => !got.has(k));
          const extra = [...got.keys()].filter((k) => !want.has(k));
          const changed = [...got.keys()].filter((k) => want.has(k) && want.get(k) !== got.get(k));
          const names = (ks) => [...new Set(ks.map((k) => groupOf(app, k)))].slice(0, 8).join(", ");
          problems.push(`${at} boundary ${id}: missing [${names(missing)}] extra [${names(extra)}] changed [${names(changed)}]`);
        }
        for (const [k, v] of got) union.set(k, v);
      });
      const chainWant = leaves(select(catalogue, [...new Set(r.chain.flatMap((id) => entryPaths(app, groups, id)))]));
      if (!mapEq(chainWant, union)) problems.push(`${at}: the route union differs from the expected chain groups`);
      if (isStudentChain(r.chain)) {
        studentCases++;
        for (const k of union.keys()) if (EXCLUDED[app](k) && !isException(app, k)) problems.push(`${at}: forbidden path ${k}`);
        const present = [...union.keys()].some((k) => isException(app, k));
        const exists = [...leaves(catalogue).keys()].some((k) => isException(app, k));
        if (r.chain.includes("(student)/student") && exists && !present) problems.push(`${at}: the named exception ${EXCEPTION[app]} is absent`);
      }
    }
    lines.push(`${app}: ${cases} cases checked${projected ? " (projected)" : ""}; ${studentCases} in the student chain; each (student)/student case holds ${EXCEPTION[app]}`);
  }
  if (problems.length) failList("assert-groups FAILED", problems);
  console.log(["assert-groups ok: exact groups, no forbidden path, T-1 and T-2 hold in every locale", ...lines].join("\n"));
}

function compare(projected) {
  const revision = revisionNow();
  const base = readJson(join(DIR, "baseline.json"));
  const md = ["# Comparison", "", `Candidate revision: \`${revision}\`${projected ? " (projected boundaries of the planned split)" : ""}. Baseline revision: \`${base.revision}\`. Node \`${process.version}\`. zlib \`${process.versions.zlib}\`.`, ""];
  if (base.node !== process.version || base.zlib !== process.versions.zlib) problems.push(`runtime differs from the baseline: node ${base.node} zlib ${base.zlib}`);
  for (const app of option("--app") ? [option("--app")] : APPS) {
    const totals = routeTotals(boundariesOf(loadApp(app, revision), projected));
    const before = base.apps[app].routes;
    const byLocale = {};
    for (const [key, now] of Object.entries(totals)) {
      const was = before[key];
      if (!was) { problems.push(`${app}: ${key} is not in baseline.json`); continue; }
      if (now.raw > was.raw || now.gzip > was.gzip) problems.push(`T-3 ${app} ${key}: grows (raw ${was.raw} -> ${now.raw}, gzip ${was.gzip} -> ${now.gzip})`);
      const l = key.split("|")[0];
      const b = (byLocale[l] ??= { cases: 0, was: { raw: 0, gzip: 0 }, now: { raw: 0, gzip: 0 }, least: Infinity });
      b.cases++;
      b.was = add(b.was, was);
      b.now = add(b.now, now);
      b.least = Math.min(b.least, was.raw - now.raw);
    }
    for (const key of Object.keys(before)) if (!totals[key]) problems.push(`${app}: baseline case ${key} is missing from the candidate`);
    md.push(`## ${app}`, "", "| Locale | Cases | Baseline raw | Candidate raw | Raw change | Baseline gzip | Candidate gzip | Gzip change | Smallest raw saving |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|");
    for (const [l, b] of Object.entries(byLocale)) md.push(`| ${l} | ${b.cases} | ${fmt(b.was.raw)} | ${fmt(b.now.raw)} | ${fmt(b.now.raw - b.was.raw)} | ${fmt(b.was.gzip)} | ${fmt(b.now.gzip)} | ${fmt(b.now.gzip - b.was.gzip)} | ${fmt(b.least)} |`);
    md.push("");
  }
  if (problems.length) failList("compare FAILED (T-3)", problems);
  md.push("T-3 holds: no case grows in raw or gzip bytes.");
  console.log(md.join("\n"));
}

if (flag("--baseline")) baseline();
else if (flag("--assert-groups")) assertGroups(flag("--projected"));
else if (flag("--compare")) compare(flag("--projected"));
else {
  console.error("usage: node measure.mjs --baseline | --assert-groups [--projected] [--app A] | --compare [--projected] [--app A]");
  process.exit(2);
}
