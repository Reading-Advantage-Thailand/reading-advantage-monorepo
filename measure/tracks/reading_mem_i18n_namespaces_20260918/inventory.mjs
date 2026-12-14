#!/usr/bin/env node
/**
 * Namespace inventory tool of track reading_mem_i18n_namespaces_20260918.
 *
 *   node inventory.mjs --check-parity   normalized fixture rows of both scanners must be identical
 *   node inventory.mjs --list           compare the scan with the filesystem and a regex call-site search,
 *                                       then write groups.json (add --markdown to write inventory.md)
 *
 * It reads `scan-reading.json` and `scan-primary.json` from its own folder. The app tests write them
 * only when `I18N_CAPTURE_DIR` names this folder. It imports no app module and no app test.
 * Exit 0 means every check passed. Any other exit means a listed failure.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const T = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(T, "../../..");
const APPS = { reading: "apps/reading-advantage", primary: "apps/primary-advantage" };
const ENTRY_NAMES = new Set(["page", "layout", "template", "default", "loading", "error", "not-found", "global-error"]);
const SKIP_DIRS = new Set(["node_modules", ".next", ".turbo", "dist", "build", "coverage", "out", "__tests__", "__test__", "__mocks__", "test-support", "tests", "e2e", "test-results", "playwright-report", "playwright", "cache"]);
const FACTORY_CALL = /\b(?:use(?:ScopedI18n|I18n|Translations)|get(?:ScopedI18n|I18n|Translations))\s*\(/g;
/** Unresolved edges that stay: each has a reason. Any other unresolved edge fails the list. */
const KNOWN_UNRESOLVED = [
  { file: /^\.\.\/\.\.\/packages\/domain\/src\/codecamp\/github-issues\.ts$/, spec: /^@reading-advantage\/integrations-github$/, reason: "the workspace package does not exist; the module is not a route dependency" },
  { file: /^(i18n\.ts|i18n\/request\.ts)$/, spec: /^<`.*\$\{locale\}.*`>$/, reason: "request config loads one catalogue by locale; the catalogues are data, not route code" },
  { file: /^eslint\.config\.mjs$/, spec: /^@reading-advantage\/config\/eslint$/, reason: "lint config, not route code" },
];

const fail = (lines) => {
  console.error(lines.join("\n"));
  process.exit(1);
};

const load = (app) => {
  const file = join(T, `scan-${app}.json`);
  if (!existsSync(file)) fail([`missing capture ${file}: run the app scan with I18N_CAPTURE_DIR set`]);
  return JSON.parse(readFileSync(file, "utf8"));
};

const sortRows = (rows) => [...rows].map((r) => JSON.stringify(r)).sort();

function checkParity() {
  const a = load("reading");
  const b = load("primary");
  const problems = [];
  if (a.revision !== b.revision) problems.push(`revision differs: reading ${a.revision}, primary ${b.revision}`);
  if (!a.fixtures?.length || !b.fixtures?.length) problems.push("a capture holds no fixture rows");
  const names = new Set([...(a.fixtures ?? []), ...(b.fixtures ?? [])].map((f) => f.name));
  for (const name of [...names].sort()) {
    const fa = a.fixtures.find((f) => f.name === name);
    const fb = b.fixtures.find((f) => f.name === name);
    if (!fa || !fb) { problems.push(`fixture ${name}: present in only one capture`); continue; }
    if (!fa.rows.length) problems.push(`fixture ${name}: no rows`);
    const sa = sortRows(fa.rows);
    const sb = sortRows(fb.rows);
    if (JSON.stringify(sa) !== JSON.stringify(sb)) problems.push(`fixture ${name}: rows differ\n  reading: ${sa.join(" | ")}\n  primary: ${sb.join(" | ")}`);
  }
  if (problems.length) fail(["parity FAILED", ...problems]);
  console.log(`parity ok: ${names.size} fixtures give identical normalized rows in both scanners (revision ${a.revision})`);
}

/** Blanks comments and keeps newlines, so line numbers stay true. Strings and templates stay intact. */
function stripComments(src) {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === "/" && n === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") out += "\n"; i++; }
      i += 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      out += c;
      i++;
      while (i < src.length && src[i] !== q) {
        if (src[i] === "\\") { out += src[i] + (src[i + 1] ?? ""); i += 2; continue; }
        if (src[i] === "\n" && q !== "`") break;
        out += src[i];
        i++;
      }
      out += src[i] ?? "";
      i++;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function walk(dir, visit) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith(".")) walk(join(dir, e.name), visit); }
    else visit(join(dir, e.name));
  }
}

const isProduction = (f) => /\.[cm]?[jt]sx?$/.test(f) && !/(\.(test|spec)\.[cm]?[jt]sx?$)|(\.d\.ts$)/.test(f);

/** Independent discovery of factory call sites: a text search, no parser. Returns `file:line` keys. */
function discoverCalls(app) {
  const root = join(REPO, APPS[app]);
  const found = new Set();
  walk(root, (f) => {
    if (!isProduction(f)) return;
    const text = stripComments(readFileSync(f, "utf8"));
    for (const m of text.matchAll(FACTORY_CALL)) {
      const before = text.slice(Math.max(0, m.index - 12), m.index);
      if (/function\s+$/.test(before) || /\.\s*$/.test(before)) continue;
      const line = text.slice(0, m.index).split("\n").length;
      found.add(`${f.slice(root.length + 1)}:${line}`);
    }
  });
  return found;
}

function discoverRoutes(app) {
  const root = join(REPO, APPS[app], "app/[locale]");
  const found = new Set();
  walk(root, (f) => {
    const base = f.slice(f.lastIndexOf("/") + 1).replace(/\.[jt]sx?$/, "");
    if (/\.[jt]sx?$/.test(f) && ENTRY_NAMES.has(base)) found.add(f.slice(join(REPO, APPS[app]).length + 1));
  });
  return found;
}

/** Test files that name the root layout. This is the plan search `rg -l 'app/\[locale\]/layout|RootLayout' ... -g '*.test.*'`. */
function rootConsumers(app) {
  const root = join(REPO, APPS[app]);
  const found = [];
  const skip = new Set(["node_modules", ".next", ".turbo", "dist", "coverage", "out"]);
  const visit = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const f = join(dir, e.name);
      if (e.isDirectory()) { if (!skip.has(e.name)) visit(f); }
      else if (/\.test\./.test(e.name) && /app\/\[locale\]\/layout|RootLayout/.test(readFileSync(f, "utf8"))) found.push(f.slice(REPO.length + 1));
    }
  };
  visit(root);
  return found.sort();
}

const diff = (label, left, right, a, b) => {
  const onlyA = [...left].filter((x) => !right.has(x)).sort();
  const onlyB = [...right].filter((x) => !left.has(x)).sort();
  const out = [];
  if (onlyA.length) out.push(`${label}: only in ${a}: ${onlyA.join(", ")}`);
  if (onlyB.length) out.push(`${label}: only in ${b}: ${onlyB.join(", ")}`);
  return out;
};

const union = (lists) => [...new Set(lists.flat())].sort();

/** Replaces a prefix that is not a catalogue group by the catalogue groups below it. */
const expandWhole = (needs, catalogue) => {
  const set = new Set(catalogue);
  return union(needs.map((g) => (set.has(g) ? [g] : catalogue.filter((c) => c.startsWith(`${g}.`)).length ? catalogue.filter((c) => c.startsWith(`${g}.`)) : [g])));
};

function checkApp(app, scan) {
  const problems = [];
  const calls = new Set(scan.factoryCalls.filter((c) => !c.file.startsWith("../../")).map((c) => `${c.file}:${c.line}`));
  const found = discoverCalls(app);
  problems.push(...diff(`${app} call sites`, calls, found, "the scan", "the text search"));
  const routes = new Set(scan.routes.map((r) => r.file));
  problems.push(...diff(`${app} route files`, routes, discoverRoutes(app), "the scan", "the filesystem"));
  const reached = new Set(scan.reachedFiles);
  for (const s of scan.sites) if (s.cls === "unresolved" && !s.unreachable) problems.push(`${app} unresolved site: ${s.file}:${s.line} ${s.expr} (${s.reason})`);
  for (const e of scan.unresolvedEdges) {
    const known = KNOWN_UNRESOLVED.find((k) => k.file.test(e.file) && k.spec.test(e.spec));
    if (!known) problems.push(`${app} unresolved edge: ${e.file} imports ${e.spec}${reached.has(e.file) ? " (reached from a route)" : ""}`);
  }
  if (!scan.sites.length) problems.push(`${app}: the scan holds no sites`);
  return { problems, calls: calls.size, found: found.size };
}

function buildGroups(app, scan) {
  const catalogue = union(Object.values(scan.catalogue));
  const layouts = {};
  for (const [id, l] of Object.entries(scan.layouts)) {
    const chainNeeds = expandWhole(union([...l.chain.map((c) => scan.layouts[c].needs), l.needs]), catalogue);
    const entry = expandWhole(l.entry, catalogue);
    layouts[id] = {
      chain: l.chain,
      required: entry,
      chainRequired: chainNeeds,
      forbidden: catalogue.filter((g) => !chainNeeds.includes(g)),
      serverOnly: l.serverOnly,
      paths: l.paths,
    };
  }
  const missingEverywhere = union(Object.values(layouts).map((l) => l.chainRequired)).filter((g) => !catalogue.includes(g));
  return { catalogueGroups: catalogue, layouts, requiredButAbsentFromEveryLocale: missingEverywhere };
}

const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");

function markdown(app, scan, groups, T1T2) {
  const lines = [];
  lines.push(`## ${app === "reading" ? "Reading Advantage" : "Primary Advantage"}`, "", `Revision of the capture: \`${scan.revision}\`. Split rule: second segment for ${scan.twoSegment.map((x) => `\`${x}\``).join(", ")}; first segment for every other group.`, "");
  lines.push("### Layouts", "", "| Layout | Parent layouts | Entry groups (inherited groups removed) | Server-only groups |", "|---|---|---|---|");
  for (const [id, l] of Object.entries(groups.layouts)) lines.push(`| \`${id}\` | ${l.chain.map((c) => `\`${c}\``).join(", ") || "-"} | ${l.required.map((g) => `\`${g}\``).join(", ") || "-"} | ${l.serverOnly.map((g) => `\`${g}\``).join(", ") || "-"} |`);
  lines.push("", "### Route entries", "", "| Route | Kind | Owning layout | File |", "|---|---|---|---|");
  for (const r of [...scan.routes].sort((a, b) => a.file.localeCompare(b.file))) lines.push(`| \`${r.route}\` | ${r.kind} | \`${r.layout}\` | \`${r.file}\` |`);
  lines.push("", "### Root layout consumers in tests", "", "Test files that name the root layout. Tasks 2.2 and 3.2 keep them green.", "");
  lines.push(...rootConsumers(app).map((f) => `- \`${f}\``));
  lines.push("", "### Locale gaps", "", "A gap is a required path that a source catalogue lacks. A gap does not fail the split (FR-2). Sites with several scope alternatives are checked at group level only.", "");
  for (const l of Object.keys(scan.gaps)) {
    lines.push(`- \`${l}\` groups absent: ${scan.groupGaps[l].map((g) => `\`${g}\``).join(", ") || "none"}`);
    lines.push(`- \`${l}\` exact paths absent: ${scan.gaps[l].map((g) => `\`${g}\``).join(", ") || "none"}`);
  }
  if (scan.sourceGaps) for (const l of Object.keys(scan.sourceGaps)) {
    lines.push(`- \`${l}\` source (before overlay) groups absent: ${scan.sourceGroupGaps[l].map((g) => `\`${g}\``).join(", ") || "none"}`);
    lines.push(`- \`${l}\` source (before overlay) exact paths absent: ${scan.sourceGaps[l].map((g) => `\`${g}\``).join(", ") || "none"}`);
  }
  lines.push("", "### Unresolved edges kept", "");
  for (const e of scan.unresolvedEdges) lines.push(`- \`${e.file}\` imports \`${e.spec}\`: ${KNOWN_UNRESOLVED.find((k) => k.file.test(e.file) && k.spec.test(e.spec))?.reason}`);
  lines.push("", "### Student-chain exposure to the T-1 and T-2 exclusions", "", T1T2.length ? "Each row is a client site in the student chain that reads a group that T-1 or T-2 excludes. A named exception covers the row, or Task 1.3 must record it." : "No client site in the student chain reads an excluded group.", "");
  for (const x of T1T2) lines.push(`- \`${x.group}\` ← \`${x.file}:${x.line}\` \`${cell(x.expr)}\` → ${x.paths.map((p) => `\`${p}\``).join(", ")}`);
  lines.push("", "### Whole-object reads", "");
  const whole = scan.sites.filter((s) => s.whole);
  lines.push(...(whole.length ? whole.map((s) => `- \`${s.file}:${s.line}\` \`${cell(s.expr)}\` → ${s.paths.map((p) => `\`${p}\``).join(", ")}`) : ["None."]));
  lines.push("", "### Unreachable sites", "", "No route entry reaches these files. They need no layout group.", "");
  const unreachable = [...new Set(scan.sites.filter((s) => s.unreachable).map((s) => s.file))].sort();
  lines.push(...(unreachable.length ? unreachable.map((f) => `- \`${f}\``) : ["None."]));
  lines.push("", "### Sites", "", "One line for each site: line, expression, finite path alternatives, class and method, context, layouts and routes. `client` means a client module reaches the site. `server` means only a server module reads it.", "");
  const byFile = new Map();
  for (const s of scan.sites) (byFile.get(s.file) ?? byFile.set(s.file, []).get(s.file)).push(s);
  for (const [file, list] of [...byFile].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`#### \`${file}\``, "");
    for (const s of list.sort((a, b) => a.line - b.line)) {
      const ctx = s.unreachable ? "unreachable" : s.clientLayouts.length ? (s.serverReached ? "client+server" : "client") : "server";
      const routes = s.clientRoutes.length ? s.clientRoutes.slice(0, 2).join("; ") + (s.clientRoutes.length > 2 ? ` +${s.clientRoutes.length - 2}` : "") : "-";
      const alt = s.paths.length ? s.paths.join(" | ") : (s.reason ?? "-");
      lines.push(`- L${s.line} \`${cell(s.expr).slice(0, 90)}\` → ${alt} · ${s.cls}/${s.method} · ${ctx} · layouts: ${s.clientLayouts.join(", ") || "-"} · routes: ${routes}`);
    }
    lines.push("");
  }
  return lines;
}

const T1_PREFIXES = ["pages.teacher", "pages.admin", "pages.system", "pages.systemLicense"];
const isExcluded = (app, group) =>
  app === "reading"
    ? T1_PREFIXES.some((p) => group === p || group.startsWith(`${p}.`))
    : /^(Teacher|teacher|Admin|admin|System|system|Public)/.test(group);

function studentExposure(app, scan) {
  const out = [];
  for (const s of scan.sites) {
    if (!s.clientLayouts.some((l) => l === "(student)/student" || l === "root")) continue;
    for (const g of s.prefixes) if (isExcluded(app, g)) out.push({ group: g, file: s.file, line: s.line, expr: s.expr, paths: s.paths });
  }
  return out.sort((a, b) => a.group.localeCompare(b.group) || a.file.localeCompare(b.file) || a.line - b.line);
}

function list() {
  const out = { revision: null };
  const problems = [];
  const md = [];
  const header = [];
  for (const app of Object.keys(APPS)) {
    const scan = load(app);
    const r = checkApp(app, scan);
    problems.push(...r.problems);
    out.revision ??= scan.revision;
    if (out.revision !== scan.revision) problems.push(`${app}: capture revision ${scan.revision} differs from ${out.revision}`);
    out[app] = buildGroups(app, scan);
    out[app].exposure = studentExposure(app, scan);
    header.push(`${app}: call sites ${r.calls} in the scan, ${r.found} in the text search; routes ${scan.routes.length}`);
    md.push(...markdown(app, scan, out[app], out[app].exposure), "");
  }
  console.log(header.join("\n"));
  if (problems.length) fail(["list FAILED: coverage is not exact", ...problems]);
  for (const app of Object.keys(APPS)) delete out[app].exposure;
  writeFileSync(join(T, "groups.json"), `${JSON.stringify(out, null, 1)}\n`);
  console.log("coverage exact: call sites, route files and edges match; no unresolved site; wrote groups.json");
  if (process.argv.includes("--markdown")) {
    const doc = ["# Namespace inventory", "", `Generated by \`node "$T/inventory.mjs" --list --markdown\` from the independent scans at \`${out.revision}\`. Task 1.2b.`, "", ...md];
    writeFileSync(join(T, "inventory.md"), `${doc.join("\n")}\n`);
    console.log("wrote inventory.md");
  }
}

const mode = process.argv[2];
if (mode === "--check-parity") checkParity();
else if (mode === "--list") list();
else {
  console.error("usage: node inventory.mjs --check-parity | --list [--markdown]");
  process.exit(2);
}
