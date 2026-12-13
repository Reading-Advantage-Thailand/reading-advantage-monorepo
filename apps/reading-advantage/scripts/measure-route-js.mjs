#!/usr/bin/env node
// Prints the initial client JS size of chosen routes from a finished `next build`.
// Usage: node measure-route-js.mjs <distDir> [--json] [--lazy] [--assert-lazy] [--marker-chunks] [--diff <otherDistDir>]
// Initial JS of a route = rootMainFiles of build-manifest.json + every file listed
// in entryJSFiles of the route's page_client-reference-manifest.js (page, layouts,
// error boundaries). Lazy chunks (next/dynamic after load) are not listed there.
//   --lazy           per-phase, per-game marker table for the lesson route (initial set and whole build)
//   --assert-lazy    like --lazy; exit 1 when a lazy marker is in the lesson initial set or in no chunk
//   --marker-chunks  size of every chunk of the whole build that holds a marker of MARKERS
//   --diff <dist>    gzip bytes per route of <dist> minus <distDir> (positive = <dist> is larger)
// Incomplete input is an error, never an empty result: a missing manifest, a manifest without
// entryJSFiles, an empty rootMainFiles list, and a referenced chunk file that cannot be read all
// throw, and the command exits 1. All nine routes must be present.
/* global process, console */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import vm from "node:vm";

export const ROUTES = [
  "student/lesson/[articleId]",
  "student/dashboard",
  "student/reports",
  "student/read/[articleId]",
  "student/read",
  "student/stories",
  "student/stories/[storyId]/[chapterNumber]",
  "student/sentences",
  "student/vocabulary",
];

export const LESSON_ROUTE = "student/lesson/[articleId]";

export const MARKERS = {
  konva: "Konva",
  muiRating: "MuiRating",
  lodash: "__lodash_hash_undefined__",
  recharts: "recharts-wrapper",
};

// One string for each lazy unit. The string is unique in the source of apps/reading-advantage
// (checked 2026-12-13) and occurs in exactly one chunk of the baseline build. Phases 7, 8, 9,
// and 11 are thin wrappers, so their marker comes from the component that the phase renders.
export const PHASE_MARKERS = {
  phase1: "p-4 bg-gray-100 dark:bg-gray-800 rounded-xl border-l-4 border-blue-500",
  phase2: "Audio not available or error occurred",
  phase3: "mt-2 text-xs text-green-600 dark:text-green-400",
  phase4: "font-semibold text-indigo-800 dark:text-indigo-200 mb-3",
  phase5: "Audio data loaded",
  phase6: "Translation API call failed, continuing with empty translations",
  phase7: "Failed to fetch quiz data:",
  phase8: "h-12 w-12 text-red-500 mx-auto mb-4",
  phase9: "Failed to fetch flashcards",
  phase10: "Error initializing Phase 10:",
  phase11: "Failed to save session progress",
  phase12: "Missing translations detected, generating translations...",
  phase13: "h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500",
  phase14: "Needs Practice",
};

export const GAME_MARKERS = {
  wizardZombie: "/games/vocabulary/wizard-vs-zombie/player_3x3_pose_sheet.png",
  runeMatch: "/games/vocabulary/rune-match/runes/rune_base_3x2_pose_sheet.png",
  dragonFlight: "/games/vocabulary/dragon-flight/gates-3x3-sheet-facing-up.png",
  magicDefense: "magicDefense.defenseBriefing",
};

/**
 * Reads the chunk list of one route from its client reference manifest text.
 * The manifest is a JS file that assigns to globalThis.__RSC_MANIFEST, so it is
 * evaluated in an empty vm context. Production manifests build entryJSFiles with
 * helper calls, so the text cannot be parsed as JSON.
 * @param manifestText Text of page_client-reference-manifest.js.
 * @returns Unique chunk paths from entryJSFiles, relative to the dist folder.
 */
export function entryChunks(manifestText) {
  const ctx = { globalThis: {} };
  ctx.globalThis = ctx;
  vm.runInNewContext(manifestText, ctx);
  const files = new Set();
  for (const m of Object.values(ctx.__RSC_MANIFEST ?? {}))
    for (const list of Object.values(m.entryJSFiles ?? {}))
      for (const f of list ?? []) files.add(f);
  if (files.size === 0) throw new Error("manifest holds no entryJSFiles");
  return [...files].map((f) => f.replace(/^\/?(_next\/)?/, ""));
}

/**
 * Lists the initial chunks of one route.
 * @param dist Path of the build output folder.
 * @param route Route path under app/[locale]/(student)/.
 * @param rootMain Chunks of rootMainFiles from build-manifest.json.
 * @returns Chunk paths relative to the dist folder.
 * @throws When the route manifest is missing or holds no entryJSFiles.
 */
export function routeChunks(dist, route, rootMain) {
  const file = join(dist, "server/app/[locale]/(student)", route, "page_client-reference-manifest.js");
  if (!existsSync(file)) throw new Error(`missing manifest for route ${route}`);
  return [...new Set([...rootMain, ...entryChunks(readFileSync(file, "utf8"))])];
}

/**
 * Measures one route.
 * @param dist Path of the build output folder.
 * @param route Route path under app/[locale]/(student)/.
 * @param rootMain Chunks of rootMainFiles from build-manifest.json.
 * @returns Chunk count, raw bytes, gzip bytes, and marker hit counts.
 * @throws When the manifest is missing or a listed chunk file cannot be read.
 */
export function measureRoute(dist, route, rootMain) {
  const chunks = routeChunks(dist, route, rootMain);
  let raw = 0;
  let gz = 0;
  const hits = Object.fromEntries(Object.keys(MARKERS).map((k) => [k, 0]));
  for (const c of chunks) {
    const p = join(dist, c);
    if (!existsSync(p)) throw new Error(`route ${route}: chunk file ${c} is missing`);
    const buf = readFileSync(p);
    raw += buf.length;
    gz += gzipSync(buf, { level: 9 }).length;
    const text = buf.toString("utf8");
    for (const [k, m] of Object.entries(MARKERS)) if (text.includes(m)) hits[k]++;
  }
  return { route, chunks: chunks.length, raw, gzip: gz, hits };
}

/**
 * Reads every JS file under static/chunks of the build.
 * @param dist Path of the build output folder.
 * @returns One entry for each file: the path relative to the dist folder and the buffer.
 */
export function wholeBuildChunks(dist) {
  const out = [];
  const walk = (rel) => {
    for (const e of readdirSync(join(dist, rel), { withFileTypes: true })) {
      const r = join(rel, e.name);
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith(".js")) out.push({ path: r, buf: readFileSync(join(dist, r)) });
    }
  };
  walk("static/chunks");
  return out;
}

/**
 * Counts, for each lazy marker, the chunks of the lesson initial set and of the whole build.
 * A lazy unit is split correctly when its initial count is 0 and its whole-build count is 1 or more.
 * @param dist Path of the build output folder.
 * @param rootMain Chunks of rootMainFiles from build-manifest.json.
 * @returns One row for each marker: name, initial chunk count, whole-build chunk count.
 * @throws When the lesson manifest or a listed chunk is missing, or the build holds no chunk.
 */
export function lazyReport(dist, rootMain) {
  const initial = routeChunks(dist, LESSON_ROUTE, rootMain).map((c) => {
    if (!existsSync(join(dist, c))) throw new Error(`lesson route: chunk file ${c} is missing`);
    return readFileSync(join(dist, c), "utf8");
  });
  const whole = wholeBuildChunks(dist).map((c) => c.buf.toString("utf8"));
  if (whole.length === 0) throw new Error("build holds no chunk under static/chunks");
  const all = { ...PHASE_MARKERS, ...GAME_MARKERS };
  return Object.entries(all).map(([name, marker]) => ({
    name,
    initial: initial.filter((t) => t.includes(marker)).length,
    whole: whole.filter((t) => t.includes(marker)).length,
  }));
}

/**
 * Lists the chunks of the whole build that hold a marker of MARKERS.
 * @param dist Path of the build output folder.
 * @returns For each marker name, the raw and gzip bytes (level 9) of each holding chunk, largest first.
 */
export function markerChunks(dist) {
  const chunks = wholeBuildChunks(dist).map((c) => ({
    raw: c.buf.length,
    gzip: gzipSync(c.buf, { level: 9 }).length,
    text: c.buf.toString("utf8"),
  }));
  return Object.fromEntries(
    Object.entries(MARKERS).map(([k, m]) => [
      k,
      chunks
        .filter((c) => c.text.includes(m))
        .map(({ raw, gzip }) => ({ raw, gzip }))
        .sort((a, b) => b.raw - a.raw),
    ]),
  );
}

/**
 * Reads the root main chunks of a build.
 * @param dist Path of the build output folder.
 * @returns The rootMainFiles list of build-manifest.json.
 * @throws When the file is missing or the list is missing or empty.
 */
export function readRootMain(dist) {
  const file = join(dist, "build-manifest.json");
  if (!existsSync(file)) throw new Error(`missing ${file}`);
  const list = JSON.parse(readFileSync(file, "utf8")).rootMainFiles;
  if (!Array.isArray(list) || list.length === 0) throw new Error("build-manifest.json holds no rootMainFiles");
  return list;
}

/**
 * Computes the gzip difference of each route between two builds.
 * @param rowsA Rows of the first build, from measureRoute.
 * @param rowsB Rows of the second build, from measureRoute.
 * @returns One row for each route: raw and gzip bytes of B minus A.
 */
export function diffRows(rowsA, rowsB) {
  return rowsA.map((a, i) => {
    const b = rowsB[i];
    return { route: a.route, rawDiff: b.raw - a.raw, gzipDiff: b.gzip - a.gzip };
  });
}

if (process.argv[1] && process.argv[1].endsWith("measure-route-js.mjs")) {
  const dist = process.argv[2];
  if (!dist) {
    console.error(
      "usage: node measure-route-js.mjs <distDir> [--json] [--lazy] [--assert-lazy] [--marker-chunks] [--diff <otherDistDir>]",
    );
    process.exit(2);
  }
  try {
    run(dist);
  } catch (error) {
    console.error(`measure failed: ${error.message}`);
    process.exit(1);
  }
}

/**
 * Runs the command line modes on one build output folder.
 * @param dist Path of the build output folder.
 */
function run(dist) {
  const rootMain = readRootMain(dist);
  const rows = ROUTES.map((r) => measureRoute(dist, r, rootMain));
  const flag = (f) => process.argv.includes(f);
  if (flag("--lazy") || flag("--assert-lazy")) {
    const report = lazyReport(dist, rootMain);
    console.log("marker | lesson initial chunks | whole-build chunks");
    for (const r of report) console.log(`${r.name} | ${r.initial} | ${r.whole}`);
    const bad = report.filter((r) => r.initial > 0 || r.whole === 0);
    if (flag("--assert-lazy") && bad.length) {
      console.error(`lazy check failed: ${bad.map((r) => r.name).join(", ")}`);
      process.exit(1);
    }
  } else if (flag("--marker-chunks")) {
    for (const [k, list] of Object.entries(markerChunks(dist)))
      console.log(`${k}: ${list.length} chunks | ${list.map((c) => `${c.raw}/${c.gzip}`).join(" ")}`);
  } else if (flag("--diff")) {
    const other = process.argv[process.argv.indexOf("--diff") + 1];
    const otherRows = ROUTES.map((r) => measureRoute(other, r, readRootMain(other)));
    console.log("route | raw bytes diff | gzip bytes diff (other minus first)");
    for (const d of diffRows(rows, otherRows)) console.log(`${d.route} | ${d.rawDiff} | ${d.gzipDiff}`);
  } else if (flag("--json")) console.log(JSON.stringify(rows, null, 2));
  else {
    console.log("route | chunks | raw bytes | gzip bytes | konva/muiRating/lodash/recharts chunk hits");
    for (const r of rows)
      console.log(
        `${r.route} | ${r.chunks} | ${r.raw} | ${r.gzip} | ${r.hits.konva}/${r.hits.muiRating}/${r.hits.lodash}/${r.hits.recharts}`,
      );
  }
}
