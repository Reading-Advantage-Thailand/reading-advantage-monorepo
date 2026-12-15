#!/usr/bin/env node
/**
 * Namespace inventory tool of track reading_mem_i18n_namespaces_20260918.
 *
 *   node inventory.mjs --check-parity   normalized fixture rows of both scanners must be identical
 *   node inventory.mjs --list           compare the scan with the filesystem and a regex call-site search,
 *                                       then write groups.json (add --markdown to write inventory.md)
 *   node inventory.mjs --check-exceptions  every student-chain read of a T-1 or T-2 group is covered by its named exception
 *   node inventory.mjs --write-walk     write walk-fixtures.md from the FR-5 route set of the scans
 *   node inventory.mjs --check-walk     compare walk.md with the fixture matrix (AC-5); add --fixtures <file> to test a matrix
 *
 * It reads `scan-reading.json` and `scan-primary.json` from its own folder. The app tests write them
 * only when `I18N_CAPTURE_DIR` names this folder. It imports no app module and no app test.
 * Exit 0 means every check passed. Any other exit means a listed failure.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const T = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(T, "../../..");
/** Folder of the JSON captures and the walk files. Tests pass `--dir`; the default is this folder. */
const DIR = process.argv.includes("--dir") ? process.argv[process.argv.indexOf("--dir") + 1] : T;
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
  const file = join(DIR, `scan-${app}.json`);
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
  writeFileSync(join(DIR, "groups.json"), `${JSON.stringify(out, null, 1)}\n`);
  console.log("coverage exact: call sites, route files and edges match; no unresolved site; wrote groups.json");
  if (process.argv.includes("--markdown")) {
    const doc = ["# Namespace inventory", "", `Generated by \`node "$T/inventory.mjs" --list --markdown\` from the independent scans at \`${out.revision}\`. Task 1.2b.`, "", ...md];
    writeFileSync(join(DIR, "inventory.md"), `${doc.join("\n")}\n`);
    console.log("wrote inventory.md");
  }
}


const LOCALES = ["en", "th", "cn", "tw", "vi"];

/** The named exceptions of T-1 and T-2 with their cited branches. Each cited line must exist in the scan. */
const EXCEPTIONS = {
  reading: { path: "pages.teacher.AssignmentPage", cites: [{ file: "components/teacher/assign-dialog.tsx", line: 98 }], route: "student/read/[articleId] (page)" },
  primary: { path: "TeacherStudents", cites: [{ file: "components/dashboard/user-level-indicator.tsx", line: 54 }, { file: "components/dashboard/user-level-indicator.tsx", line: 91 }], route: null },
};

function checkExceptions() {
  const problems = [];
  const lines = [];
  for (const app of Object.keys(APPS)) {
    const scan = load(app);
    const ex = EXCEPTIONS[app];
    const rows = studentExposure(app, scan);
    const outside = rows.filter((r) => !r.paths.every((p) => p === ex.path || p.startsWith(`${ex.path}.`)));
    for (const r of outside) problems.push(`${app}: unlisted conflict ${r.group} <- ${r.file}:${r.line} ${r.expr} -> ${r.paths.join(", ")}`);
    if (!rows.length) problems.push(`${app}: no student-chain read of an excluded group; the cited exception has no row`);
    for (const c of ex.cites) {
      const found = scan.factoryCalls.some((f) => f.file === c.file && f.line === c.line) || scan.sites.some((s) => s.file === c.file && s.line === c.line);
      if (!found) problems.push(`${app}: cited branch ${c.file}:${c.line} is not in the scan`);
    }
    if (ex.route && !scan.sites.some((s) => s.file === ex.cites[0].file && (s.clientRoutes ?? []).includes(ex.route))) problems.push(`${app}: ${ex.cites[0].file} is not reached from ${ex.route}`);
    lines.push(`${app}: ${rows.length} student-chain reads of excluded groups, all under ${ex.path}; cited ${ex.cites.map((c) => `${c.file}:${c.line}`).join(", ")} present in the scan`);
  }
  if (problems.length) fail(["exceptions FAILED: a conflict needs a narrow exception in the spec (Task 1.3)", ...problems]);
  console.log(["exceptions ok: only the named T-1 and T-2 exceptions are exposed", ...lines].join("\n"));
}

/** Reading catalog IDs come from the static game-cartridges catalog, not from the database (`lib/apk/legacy-game-redirect.ts`, `games/apk/[cartridgeId]/page.tsx`). */
const READING_CATALOG_IDS = new Set(["cartridgeId", "gameId"]);
/** Primary game IDs come from static lists, not from QA data (`lib/games/catalog.ts`, `student/games/{apk,sentences,vocabulary}/.../page.tsx`). */
const PRIMARY_CATALOG_SOURCES = {
  cartridgeId: "static 3D registry `@reading-advantage/game-cartridges-3d` (`gameFor` in `lib/games/catalog.ts`; a legacy ID in `LEGACY_GAME_IDS` redirects), recorded by the agent",
  gameId: "`OLD_GAME_PATHS` in `lib/games/catalog.ts`: `potion-rush` (`sentences`); `dragon-rider`, `enchanted-library`, `rpg-battle`, `rune-match` (`vocabulary`), recorded by the agent",
};
const fixtureSource = (app, id) => app === "primary" ? (PRIMARY_CATALOG_SOURCES[id] ?? "QA data of the tagged candidate") : READING_CATALOG_IDS.has(id) ? "static catalog `@reading-advantage/game-cartridges` (`getCartridgeCatalogEntry`), recorded by the agent" : "local database, recorded by the agent";

/** Reading cases whose redirect or role differs from the generic student row (checked against `proxy.ts`, `not-found.tsx`, `level/page.tsx`, `legacy-game-redirect.ts`). */
const LEVEL_NOTE = "a student with no level redirects to `/level`, so complete the level test first";
const READING_OVERRIDES = {
  "[unknown]": { role: "signed out", redirect: "signed out: the proxy redirects to `/{locale}/auth/signin` (`proxy.ts` sends every non-public path there); signed in: the proxy redirects first (`proxy.ts:105-193`): role `USER` to `/{locale}/role-selection`; a student who needs the level test to `/{locale}/level`; a student with a completed level to `/{locale}/student/read`; a teacher to `/{locale}/teacher/my-classes`; an admin to `/{locale}/admin/dashboard`; only `SYSTEM` reaches the not-found handler, which redirects to `/` (`app/[locale]/not-found.tsx`), and the proxy then sends `/` to `/{locale}/system/dashboard`" },
  "level": { role: "student without a completed level test", redirect: "none while `level` or `xp` is 0 (the level test chat renders); a student with `level > 0` and `xp > 0` is shown `SessionSyncRedirect`, which sets `window.location.href` to `/student/read` after 0.5 s (no locale in the path); the next-intl middleware (`localePrefix` is `always`) then redirects to `/{locale}/student/read`. Visit this case before the level test is complete, then complete the level test before the other Reading cases" },
  "student/games/apk/[cartridgeId]": { redirect: `none for a catalog ID; an unknown ID calls \`notFound()\`, which redirects to \`/\`; ${LEVEL_NOTE}` },
  "student/games/sentence/[gameId]": { redirect: `\`/{locale}/student/games/apk/{id}\` for a catalog ID (\`redirectLegacyGameToApk\`); an unknown ID calls \`notFound()\`, which redirects to \`/\`; ${LEVEL_NOTE}` },
  "student/games/vocabulary/[gameId]": { redirect: `\`/{locale}/student/games/apk/{id}\` for a catalog ID (\`redirectLegacyGameToApk\`); an unknown ID calls \`notFound()\`, which redirects to \`/\`; ${LEVEL_NOTE}` },
};

/** Primary cases whose redirect differs from the generic student row (checked against `proxy.ts`, `lib/route-policies.ts`, `lib/layout-guard.ts`, `lib/games/catalog.ts` and the page files). */
const PRIMARY_ROLE_NOTE = "Signed out redirects to `/{locale}/auth/signin`; teacher, admin and system roles are admitted and open the page in preview mode (`lib/route-policies.ts` `/student`, `(student)/student/layout.tsx`), so no role redirects to `/{locale}/unauthorized`.";
const PRIMARY_STUDENT_REDIRECT = `none; ${PRIMARY_ROLE_NOTE[0].toLowerCase()}${PRIMARY_ROLE_NOTE.slice(1, -1)}`;
const PRIMARY_SETTINGS_REDIRECT = "none; signed out redirects to `/{locale}/auth/signin`; every role is admitted (`lib/route-policies.ts` `/settings`), so no role redirects to `/{locale}/unauthorized`";
const PRIMARY_OVERRIDES = {
  "settings/school-profile": { redirect: PRIMARY_SETTINGS_REDIRECT },
  "settings/user-profile": { redirect: PRIMARY_SETTINGS_REDIRECT },
  "student/avatar/poses": { redirect: "`notFound()` when `NODE_ENV` is `production` (the candidate), so the not-found page renders at the same URL (`avatar/poses/page.tsx`); only a development server shows the poses. Record the case as not found" },
  "student/games/apk/[cartridgeId]": { redirect: "none for a 3D game ID; a legacy ID (`wizard-vs-zombie`, `labyrinth-goblin-king`) redirects to `/{locale}/student/games/apk/{current id}`; an unknown ID calls `notFound()`. " + PRIMARY_ROLE_NOTE },
  "student/games/sentences/[gameId]": { redirect: "308 to `/{locale}/student/games/apk/{gameId}` for `potion-rush` (`oldGameTarget`); an unknown ID calls `notFound()`. " + PRIMARY_ROLE_NOTE },
  "student/games/vocabulary/[gameId]": { redirect: "308 to `/{locale}/student/games/apk/{gameId}` for `dragon-rider`, `enchanted-library`, `rpg-battle` and `rune-match` (`oldGameTarget`); an unknown ID calls `notFound()`. " + PRIMARY_ROLE_NOTE },
  "student/read/[articleId]": { redirect: "none for a current article ID; a legacy article ID redirects to `/{locale}/student/read/{migrated id}` (`resolveLegacyArticleId`). " + PRIMARY_ROLE_NOTE },
  "student/read/[articleId]/writing": { redirect: "always redirects to `/{locale}/student/read/{articleId}` (`writing/page.tsx`). " + PRIMARY_ROLE_NOTE },
  "student/reedy": { redirect: "none for a student with an avatar profile; a student without one redirects to `/{locale}/student/avatar?from=reedy` (`reedy/page.tsx`); staff roles see the preview notice. " + PRIMARY_ROLE_NOTE },
  "student/stories/[[...path]]": { redirect: "always redirects or returns 404 (`stories/[[...path]]/page.tsx`): no path to `/{locale}/student/read/stories`; a story ID to `/{locale}/student/read/stories/{storyId}[/{chapter}]` (a legacy ID is migrated); an unknown ID or a bad chapter calls `notFound()`. " + PRIMARY_ROLE_NOTE },
  "b/[book]/[n]": { redirect: "student: redirect to `/{locale}/student/lesson/{articleId}?type=article` (`lib/book-link/open-book-link.ts:66-72`; an unpublished lesson shows the `not-ready` case page); signed out: the landing page with a sign-in link; teacher or other staff with a class book of the school: redirect to `/{locale}/teacher/class-roster/{classroomId}/books/{classBookId}/lessons/{n}` (`:77-91`); teacher without one: the `no-class` case page; admin or system without one: the `teacher-only` case page; any other role: the `wrong-account` case page; an unknown book or lesson: a case page" },
  "b/[book]/[n]/writing": { redirect: "student: redirect to `/{locale}/student/read/{articleId}` (`lib/book-link/open-book-link.ts:66-72`; an unpublished lesson shows the `not-ready` case page); signed out: the landing page with a sign-in link; teacher or other staff with a class book of the school: redirect to `/{locale}/teacher/class-roster/{classroomId}/books/{classBookId}/lessons/{n}` (`:77-91`); teacher without one: the `no-class` case page; admin or system without one: the `teacher-only` case page; any other role: the `wrong-account` case page; an unknown book or lesson: a case page" },
  "student/avatar/shop": { redirect: "none for a student with an avatar profile; a student without one redirects to `/{locale}/student/avatar?from=me` (`avatar/shop/page.tsx:41`); staff roles open the shop in preview mode with the default hero and are not redirected. " + PRIMARY_ROLE_NOTE },
  "b/[book]/[n]/[...rest]": { role: "any role", redirect: "none; always the unknown-address case page (`BookLinkCase`), no redirect for any role or for a signed-out visitor (`b/[book]/[n]/[...rest]/page.tsx`)" },
};

const BRACKET = /\[+(?:\.\.\.)?([^\[\]]+)\]+/g;
const cellText = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");

/** The FR-5 route set of an app: student pages, sign-in, an unknown URL, and the Primary book links and unauthorized. */
function walkCases(app, scan) {
  const cases = [];
  for (const r of scan.routes.filter((x) => x.kind === "page")) {
    const student = r.file.includes("/(student)/");
    const book = app === "primary" && r.route.startsWith("b/[book]");
    const unauthorized = app === "primary" && r.route === "unauthorized";
    const signin = r.route === "auth/signin";
    if (student || book || unauthorized || signin) cases.push({ id: `${app}:${r.route}`, route: r.route, kind: student ? "student" : book ? "book" : unauthorized ? "unauthorized" : "signin" });
  }
  cases.push({ id: `${app}:[unknown]`, route: "[unknown]", kind: "unknown" });
  return cases.sort((a, b) => a.id.localeCompare(b.id));
}

function walkRow(app, c, scan) {
  const params = c.kind === "unknown" ? [] : [...c.route.matchAll(BRACKET)].map((m) => m[1]);
  const url = c.kind === "unknown" ? "/{locale}/walk-unknown-path" : c.route === "/" ? "/{locale}" : `/{locale}/${c.route}`;
  const roles = { student: "student", signin: "signed out", unknown: "signed out", book: "student, then signed out", unauthorized: "student" };
  const redirects = {
    student: app === "reading" ? (c.route.startsWith("student/") ? "none; a student with no level redirects to `/level`, so complete the level test first" : "none") : PRIMARY_STUDENT_REDIRECT,
    signin: "none while signed out",
    unknown: "none; the not-found page renders at the same URL",
    book: "student: redirect into the lesson flow; signed out: the landing; other cases: a case page",
    unauthorized: "none",
  };
  const override = app === "reading" ? READING_OVERRIDES[c.route] : PRIMARY_OVERRIDES[c.route];
  if (override?.role) roles[c.kind] = override.role;
  if (override?.redirect) redirects[c.kind] = override.redirect;
  const groups = [...new Set(scan.sites.filter((s) => (s.clientRoutes ?? []).includes(`${c.route} (page)`)).flatMap((s) => s.prefixes))].sort();
  const labels = `Headings and controls show text in the locale; none empty, no raw key, no error overlay${groups.length ? `. Groups on this route: ${groups.slice(0, 6).map((g) => `\`${g}\``).join(", ")}${groups.length > 6 ? ` +${groups.length - 6}` : ""}` : ""}`;
  return `| \`${c.id}\` | \`${c.route}\` | \`${url}\` | ${roles[c.kind]} | ${params.map((p) => `\`${p}\``).join(", ") || "none"} | ${cellText(redirects[c.kind])} | ${cellText(labels)} |`;
}

function writeWalk() {
  const out = ["# Walk fixtures", "", "Task 1.4 hands this matrix to Task 4.3. Each case runs in every locale (`en`, `th`, `cn`, `tw`, `vi`). `walk.md` holds one row for each case and locale. Keep credentials out of this record. The agent saves a screenshot per case and locale.", "", "`node \"$T/inventory.mjs\" --write-walk` generates this file from the FR-5 route set of the scans. `node \"$T/inventory.mjs\" --check-walk` compares `walk.md` with it.", ""];
  const sources = {
    reading: "Local database. The agent starts it with `pnpm db:start` and connects Reading to it. The agent creates a student login for the administrator's school through `POST /api/auth/register`. The agent creates or selects content through the app and records the concrete ID. This track adds no seed script. The student needs a level (`level > 0`), or every `(student)/student` case redirects to `/level`.",
    primary: "Tagged no-traffic candidate (`pa-` tag) after the PM-approved push. The agent uses an existing student login and the IDs of the QA data of that candidate. Never build Primary locally.",
  };
  for (const app of Object.keys(APPS)) {
    const scan = load(app);
    const cases = walkCases(app, scan);
    const params = [...new Set(cases.filter((c) => c.kind !== "unknown").flatMap((c) => [...c.route.matchAll(BRACKET)].map((m) => m[1])))].sort();
    out.push(`## ${app === "reading" ? "Reading Advantage" : "Primary Advantage"}`, "", `Data source: ${sources[app]}`, "", "### Fixture IDs", "", "| Fixture ID | Source | Value |", "|---|---|---|");
    for (const p of params) out.push(`| \`${p}\` | ${fixtureSource(app, p)} | _to record before Task 4.3_ |`);
    if (app === "primary") out.push("", "### Candidate inputs", "", "Task 4.3 resolves these inputs before the first case. Record names and URLs only. Keep every credential out of this file.", "", "| Input | Source | Value |", "|---|---|---|",
      "| Revision name | the Cloud Run revision that carries the `pa-<first 8 characters of the Cloud Build ID>` tag (`apps/primary-advantage/cloudbuild.yaml:60-61`), read from the deployment of the qualifying push | _to record before Task 4.3_ |",
      "| Revision URL | the tagged URL of that revision (`https://pa-<id>---<service>-<hash>.a.run.app`) | _to record before Task 4.3_ |",
      "| Candidate SHA | the commit of that Cloud Build run. Record it in full. When it differs from `git rev-parse HEAD` of the tested checkout, `walk.md` also holds the `Candidate code identity` proof line (the deployed code equals the tested code except the V2 pin file) | _to record before Task 4.3_ |",
      "| QA student login | an existing QA student account of the candidate database (`qa_browser_sweep_20260915` users). Record the login name only; the credential stays outside the repository | _to record before Task 4.3_ |",
      "| QA staff login | one teacher login of the same school for the preview-mode cases and the unauthorized page case. Record the login name only | _to record before Task 4.3_ |");
    out.push("", "### Cases", "", "| Case | Route | URL | Role | Fixture IDs | Expected redirect | Visible labels |", "|---|---|---|---|---|---|---|");
    for (const c of cases) out.push(walkRow(app, c, scan));
    out.push("");
  }
  writeFileSync(join(DIR, "walk-fixtures.md"), `${out.join("\n")}\n`);
  console.log(`wrote walk-fixtures.md: ${Object.keys(APPS).map((a) => `${a} ${walkCases(a, load(a)).length} cases`).join(", ")} (each in ${LOCALES.length} locales)`);
}

/** The exact proof line that lets walk.md name two SHAs: the deployed candidate and the tested HEAD. */
const PROOF_LINE = /^Candidate code identity: ([0-9a-f]{40}) equals ([0-9a-f]{40}) in apps and packages except packages\/architecture-enforcement\/src\/config\/analyzer-reconciliation\.v2\.json \(git diff --stat empty\)\.?$/;

/**
 * Tells whether walk.md holds one proof line that names the candidate first and the tested HEAD second.
 * @param text The text of walk.md.
 * @param candidate The SHA of the Primary rows (the deployed candidate).
 * @param head The SHA of the Reading rows (the tested HEAD).
 * @returns True when a line has the exact form with this pair in this order.
 */
function proofNamesPair(text, candidate, head) {
  return candidate !== head && text.split("\n").some((l) => {
    const m = PROOF_LINE.exec(l.trim());
    return m !== null && m[1] === candidate && m[2] === head;
  });
}

/** An outcome that names committed jsdom tests in place of a browser result. Only an authenticated Primary row may use it. */
const COVERED_PREFIX = "covered: jsdom ";
let suiteTitles;

/** The TypeScript 5 parser that Reading resolves (`typescript5`). The scan of the suites needs a real syntax tree. */
const loadTypeScript = () => createRequire(join(REPO, APPS.reading, "package.json"))("typescript5");

/**
 * Lists the titles of the real it(...) and test(...) calls that a module load registers.
 * A title is the first string argument of a call to `it` or `test` (also `.only`, and `.each(table)(title, ...)`).
 * A comment, a string that merely holds code, `.skip`, `.todo` and any other modifier never count.
 * A call counts only when it sits in running code. Running code is found by a least fixed point:
 *   - top-level statements run;
 *   - a function runs when it is a callback argument of a call in running code, an IIFE in running code,
 *     or a named function or const arrow whose symbol (resolved by scope, so a shadowing variable or parameter is
 *     another symbol) is called, or passed by name as an argument, from running code outside its own body.
 *     A self-call and a call from a function that does not run never count.
 *   - the callee of a call is read by its ROOT identifier, through any property chain, modifier (only, concurrent,
 *     fails, each, skipIf, runIf, extend), call on call (`it.each(t)(name, fn)`), parentheses, optional chain,
 *     non-null mark, type assertion and comma wrapper (`(0, it)(...)`).
 *     A function passed as an argument (a callback, or a named function passed directly) to a call whose root is a
 *     test or hook API (it, test, bench, beforeEach, beforeAll, afterEach, afterAll, and their x-prefixed forms) does
 *     not run at load: it runs after load, so a function called only inside it, and a nested it(), do not count.
 *     Only the describe and suite families run their callbacks at load, unless skipped (skip, todo, xdescribe,
 *     skipIf(true), runIf(false)). A callback passed to any other call (forEach, map, a helper) keeps this rule.
 *   - a title counts when the it() or test() call is in running code and is not a skip, todo or x-prefixed form.
 *     it.only, it.concurrent, it.fails, it.each(table)(title, fn), it.skipIf(false) and it.runIf(true) count.
 *
 * Accepted static limits (Nits, not closed by this check):
 *   1. A block that never executes, such as `if (false) { it(...) }` or `false ? it(...) : null`, counts as running.
 *   2. A function that is assigned conditionally, or reassigned before the call, counts as the declared function.
 *   3. A callback passed to a function that never invokes it counts as running.
 *   4. Dynamic dispatch (`obj[name]()`, `fn.call(...)`) is not followed, so such a test is rejected.
 *   5. A class method, a static method, a class property arrow and `new f()` are not followed, so a test in them is rejected
 *      even when the file calls them (a conservative rejection).
 *   6. An alias (`const s = it.skip; s(...)`), a computed skip access (`it['skip']`), a tagged-template each form and a
 *      skipIf or runIf with a non-literal condition are not read as skips, so a callback passed to them counts.
 * @param text The source text of the suite.
 * @param fileName The file name. A name that ends in `x` parses as TSX.
 * @returns The titles in source order.
 */
export function suiteTitlesOf(text, fileName) {
  const ts = loadTypeScript();
  const virtual = `/__suite__/${fileName}`;
  const options = { noLib: true, noResolve: true, types: [], allowJs: true, jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.Latest };
  const host = ts.createCompilerHost(options);
  const source = ts.createSourceFile(virtual, text, ts.ScriptTarget.Latest, true, fileName.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  host.getSourceFile = (name) => (name === virtual ? source : undefined);
  host.fileExists = (name) => name === virtual;
  host.readFile = (name) => (name === virtual ? text : undefined);
  const program = ts.createProgram({ rootNames: [virtual], options, host });
  const checker = program.getTypeChecker();

  const strip = (n) => { let x = n; while (ts.isParenthesizedExpression(x)) x = x.expression; return x; };
  // Methods, constructors and accessors are function-like but never run here (limit 5), so a test inside them is rejected.
  const isFunctionLike = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n);
  /** Removes parentheses, non-null marks, type assertions and `(0, f)` comma wrappers around an expression. */
  const unwrapAll = (n) => {
    let x = n;
    for (;;) {
      if (ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x) || ts.isTypeAssertionExpression(x) || (ts.isSatisfiesExpression?.(x) ?? false)) x = x.expression;
      else if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.CommaToken) x = x.right;
      else return x;
    }
  };
  const TEST_ROOTS = new Set(["it", "test", "bench"]);
  const HOOK_ROOTS = new Set(["beforeEach", "beforeAll", "afterEach", "afterAll"]);
  const SUITE_ROOTS = new Set(["describe", "suite"]);
  /** Modifiers after which an it() or test() call still registers a test with its title. */
  const TITLE_MODIFIERS = new Set(["only", "concurrent", "sequential", "fails", "each", "skipIf", "runIf", "extend", "shuffle", "for"]);
  /**
   * Reads the callee of a call: its root identifier, the property names on the way, and whether a skip form applies.
   * The root is found through property access, element access, calls on calls (`it.each(t)(...)`), parentheses,
   * optional chains, non-null marks, type assertions and comma wrappers.
   * @param callee The callee expression of a call.
   * @returns `kind` is "test", "hook", "suite" or "other"; `skipped` is true for skip, todo, x-prefixed, skipIf(true), runIf(false).
   */
  const inspect = (callee) => {
    const names = [];
    let skipped = false;
    let x = unwrapAll(callee);
    for (;;) {
      if (ts.isCallExpression(x)) {
        const inner = unwrapAll(x.expression);
        if (ts.isPropertyAccessExpression(inner)) {
          if (inner.name.text === "skipIf" && x.arguments[0]?.kind === ts.SyntaxKind.TrueKeyword) skipped = true;
          if (inner.name.text === "runIf" && x.arguments[0]?.kind === ts.SyntaxKind.FalseKeyword) skipped = true;
        }
        x = inner;
      } else if (ts.isPropertyAccessExpression(x)) { names.push(x.name.text); x = unwrapAll(x.expression); }
      else if (ts.isElementAccessExpression(x)) { if (ts.isStringLiteralLike(x.argumentExpression)) names.push(x.argumentExpression.text); x = unwrapAll(x.expression); }
      else break;
    }
    const root = ts.isIdentifier(x) ? x.text : undefined;
    const prefixed = root !== undefined && /^x(it|test|bench|describe|suite)$/.test(root);
    const base = prefixed ? root.slice(1) : root;
    const kind = base === undefined ? "other" : TEST_ROOTS.has(base) ? "test" : HOOK_ROOTS.has(base) ? "hook" : SUITE_ROOTS.has(base) ? "suite" : "other";
    return { root, base, names, kind, skipped: skipped || prefixed || names.includes("skip") || names.includes("todo") };
  };
  /** A call that registers a test with a title: it or test (not bench), not skipped, only known modifiers. */
  const registersTitle = (call) => {
    const info = inspect(call.expression);
    return info.kind === "test" && info.base !== "bench" && !info.skipped && info.names.every((n) => TITLE_MODIFIERS.has(n));
  };
  /** The function-like node that a name declares in its own scope, or undefined (parameter, import, shadow of another kind). */
  const functionOf = (identifier) => {
    const symbol = checker.getSymbolAtLocation(identifier);
    const decl = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
    if (!decl) return undefined;
    if (ts.isFunctionDeclaration(decl)) return decl;
    if (ts.isVariableDeclaration(decl) && decl.initializer) {
      const init = strip(decl.initializer);
      if (isFunctionLike(init)) return init;
    }
    return undefined;
  };

  const calls = [];
  const collect = (node) => { if (ts.isCallExpression(node)) calls.push(node); ts.forEachChild(node, collect); };
  collect(source);

  const running = new Set();
  /** Every function-like ancestor of the node is already known to run. */
  const inRunning = (node) => {
    for (let n = node.parent; n; n = n.parent) if (isFunctionLike(n) && !running.has(n)) return false;
    return true;
  };
  const contains = (outer, inner) => inner.pos >= outer.pos && inner.end <= outer.end;
  for (let changed = true; changed;) {
    changed = false;
    const add = (fn) => { if (fn && !running.has(fn)) { running.add(fn); changed = true; } };
    for (const call of calls) {
      if (!inRunning(call)) continue;
      const callee = strip(call.expression);
      if (isFunctionLike(callee)) add(callee); // IIFE
      else if (ts.isIdentifier(callee)) {
        const fn = functionOf(callee);
        if (fn && !contains(fn, call)) add(fn); // a call from outside its own body
      }
      // A test or hook callback runs after load, and a skipped suite never runs: neither makes a function run at load.
      const info = inspect(call.expression);
      if (info.kind === "test" || info.kind === "hook" || (info.kind === "suite" && info.skipped)) continue;
      for (const arg of call.arguments) {
        const a = strip(arg);
        if (isFunctionLike(a)) add(a); // callback argument
        else if (ts.isIdentifier(a)) { const fn = functionOf(a); if (fn && !contains(fn, call)) add(fn); } // named callback
      }
    }
  }

  const titles = [];
  for (const call of calls) {
    if (!registersTitle(call) || !inRunning(call)) continue;
    const first = call.arguments[0];
    if (first && (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first))) titles.push(first.text);
  }
  return titles;
}

/** Reads the real test titles of the Primary namespace suites (`--suites <folder>` replaces the default folder). */
function primarySuiteTitles() {
  if (suiteTitles) return suiteTitles;
  const dir = process.argv.includes("--suites") ? process.argv[process.argv.indexOf("--suites") + 1] : join(REPO, APPS.primary, "__tests__/i18n-namespaces");
  suiteTitles = new Set();
  for (const name of ["providers.test.tsx", "source.test.ts"]) {
    const file = join(dir, name);
    if (existsSync(file)) for (const t of suiteTitlesOf(readFileSync(file, "utf8"), name)) suiteTitles.add(t);
  }
  return suiteTitles;
}

/**
 * Checks one covered row: a Primary row, a matched signed-out redirect, and exact titles of the Primary suites.
 * @param id The case id.
 * @param locale The locale of the row.
 * @param r The cells of the walk.md row.
 * @returns The problems of this row. An empty list means the row is accepted.
 */
function coveredProblems(id, locale, r) {
  const at = `walk.md ${id} in ${locale}`;
  if (!id.startsWith("primary:")) return [`${at}: a covered outcome is allowed only for a Primary row`];
  const out = [];
  if (!/^(yes|matched)$/i.test((r[10] ?? "").trim())) out.push(`${at}: a covered row needs a matched signed-out redirect (Redirect match "${r[10] ?? ""}")`);
  const titles = r[5].slice(COVERED_PREFIX.length).split(" + ").map((t) => t.trim());
  if (!titles.length || titles.some((t) => !t)) out.push(`${at}: the covered outcome names no test title`);
  const known = primarySuiteTitles();
  for (const t of titles) if (t && !known.has(t)) out.push(`${at}: covered title "${t}" is not a test title of the Primary providers.test.tsx or source.test.ts`);
  return out;
}

function checkWalk() {
  const fixtures = process.argv.includes("--fixtures") ? process.argv[process.argv.indexOf("--fixtures") + 1] : join(DIR, "walk-fixtures.md");
  const walkFile = join(DIR, "walk.md");
  const problems = [];
  const expected = Object.keys(APPS).flatMap((app) => walkCases(app, load(app)).map((c) => c.id));
  const matrix = existsSync(fixtures) ? readFileSync(fixtures, "utf8") : fail([`missing fixture matrix ${fixtures}`]);
  const have = new Set([...matrix.matchAll(/^\| `([a-z]+:[^`]+)` \|/gm)].map((m) => m[1]));
  for (const id of expected) if (!have.has(id)) problems.push(`missing case ${id} in the fixture matrix`);
  for (const id of have) if (!expected.includes(id)) problems.push(`case ${id} is not in the FR-5 route set`);
  if (!existsSync(walkFile)) problems.push(`missing walk record ${walkFile}`);
  else {
    const walkText = readFileSync(walkFile, "utf8");
    const cellsOf = (l) => l.split("|").slice(1, -1).map((c) => c.trim().replace(/^`|`$/g, ""));
    let header = [];
    const rows = [];
    for (const l of walkText.split("\n")) {
      if (/^\| Case \|/.test(l)) header = cellsOf(l);
      else if (/^\| `/.test(l)) rows.push(Object.assign(cellsOf(l), { header }));
    }
    if (!rows.length) problems.push("walk.md holds no case rows");
    const shas = new Set(rows.map((r) => r[2]));
    if (shas.size > 2) problems.push(`walk.md names more than two candidate SHAs: ${[...shas].join(", ")}`);
    else if (shas.size === 2 && !(() => {
      const of = (app) => new Set(rows.filter((r) => r[0].startsWith(`${app}:`)).map((r) => r[2]));
      const [p, rd] = [of("primary"), of("reading")];
      return p.size === 1 && rd.size === 1 && proofNamesPair(walkText, [...p][0], [...rd][0]);
    })()) {
      problems.push(`walk.md names more than one candidate SHA: ${[...shas].join(", ")}; no "Candidate code identity" proof line names exactly this pair (candidate first, then the tested HEAD)`);
    }
    for (const sha of shas) if (!/^[0-9a-f]{40}$/.test(sha)) problems.push(`candidate SHA "${sha}" is not a full SHA`);
    const seen = new Map();
    for (const r of rows) {
      const key = `${r[0]}@${r[1]}`;
      seen.set(key, [...(seen.get(key) ?? []), r]);
    }
    for (const [key, list] of seen) if (list.length > 1) problems.push(`duplicate walk rows for ${key}`);
    for (const id of expected) for (const l of LOCALES) {
      const r = seen.get(`${id}@${l}`)?.[0];
      if (!r) problems.push(`walk.md lacks ${id} in ${l}`);
      else {
        if (r[5].startsWith(COVERED_PREFIX)) problems.push(...coveredProblems(id, l, r));
        else if (r[5] !== "pass") problems.push(`walk.md ${id} in ${l}: outcome "${r[5]}", not pass`);
        if (id.startsWith("primary:") && !/^https:\/\//.test(r[3])) problems.push(`walk.md ${id} in ${l}: no revision URL`);
        if (!r[4]) problems.push(`walk.md ${id} in ${l}: no fixture`);
        const shot = r.header.findIndex((c) => /^screenshot$/i.test(c));
        if (shot >= 0 && (!r[shot] || r[shot] === "-")) problems.push(`walk.md ${id} in ${l}: no screenshot (a path, or the text "jsdom" for a covered row)`);
        else if (shot >= 0 && /^jsdom$/i.test(r[shot]) && !r[5].startsWith(COVERED_PREFIX)) problems.push(`walk.md ${id} in ${l}: the screenshot "jsdom" is valid only for a covered row, not for outcome "${r[5]}"`);
      }
    }
  }
  if (problems.length) fail(["check-walk FAILED", ...problems.slice(0, 40), problems.length > 40 ? `... ${problems.length - 40} more` : ""].filter(Boolean));
  console.log(`check-walk ok: ${expected.length} cases in ${LOCALES.length} locales pass at one candidate`);
}

const mode = process.argv[2];
if (mode === "--check-parity") checkParity();
else if (mode === "--list") list();
else if (mode === "--check-exceptions") checkExceptions();
else if (mode === "--write-walk") writeWalk();
else if (mode === "--check-walk") checkWalk();
else {
  console.error("usage: node inventory.mjs --check-parity | --list [--markdown] | --check-exceptions | --write-walk | --check-walk [--fixtures file] [--dir folder]");
  process.exit(2);
}
