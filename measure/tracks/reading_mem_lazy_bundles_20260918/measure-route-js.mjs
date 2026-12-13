#!/usr/bin/env node
// Prints the initial client JS size of chosen routes from a finished `next build`.
// Usage: node measure-route-js.mjs <distDir> [--json]
// Initial JS of a route = rootMainFiles of build-manifest.json + every file listed
// in entryJSFiles of the route's page_client-reference-manifest.js (page, layouts,
// error boundaries). Lazy chunks (next/dynamic after load) are not listed there.
import { readFileSync, existsSync } from "node:fs";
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

export const MARKERS = {
  konva: "Konva",
  muiRating: "MuiRating",
  lodash: "__lodash_hash_undefined__",
  recharts: "recharts-wrapper",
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
  return [...files].map((f) => f.replace(/^\/?(_next\/)?/, ""));
}

/**
 * Measures one route.
 * @param dist Path of the build output folder.
 * @param route Route path under app/[locale]/(student)/.
 * @param rootMain Chunks of rootMainFiles from build-manifest.json.
 * @returns Chunk count, raw bytes, gzip bytes, and marker hit counts.
 */
export function measureRoute(dist, route, rootMain) {
  const file = join(dist, "server/app/[locale]/(student)", route, "page_client-reference-manifest.js");
  if (!existsSync(file)) return { route, missing: true };
  const chunks = [...new Set([...rootMain, ...entryChunks(readFileSync(file, "utf8"))])];
  let raw = 0;
  let gz = 0;
  const hits = Object.fromEntries(Object.keys(MARKERS).map((k) => [k, 0]));
  for (const c of chunks) {
    const p = join(dist, c);
    if (!existsSync(p)) continue;
    const buf = readFileSync(p);
    raw += buf.length;
    gz += gzipSync(buf, { level: 9 }).length;
    const text = buf.toString("utf8");
    for (const [k, m] of Object.entries(MARKERS)) if (text.includes(m)) hits[k]++;
  }
  return { route, chunks: chunks.length, raw, gzip: gz, hits };
}

if (process.argv[1] && process.argv[1].endsWith("measure-route-js.mjs")) {
  const dist = process.argv[2];
  if (!dist) {
    console.error("usage: node measure-route-js.mjs <distDir> [--json]");
    process.exit(2);
  }
  const bm = JSON.parse(readFileSync(join(dist, "build-manifest.json"), "utf8"));
  const rootMain = bm.rootMainFiles ?? [];
  const rows = ROUTES.map((r) => measureRoute(dist, r, rootMain));
  if (process.argv.includes("--json")) console.log(JSON.stringify(rows, null, 2));
  else {
    console.log("route | chunks | raw bytes | gzip bytes | konva/muiRating/lodash/recharts chunk hits");
    for (const r of rows)
      console.log(
        r.missing
          ? `${r.route} | MISSING`
          : `${r.route} | ${r.chunks} | ${r.raw} | ${r.gzip} | ${r.hits.konva}/${r.hits.muiRating}/${r.hits.lodash}/${r.hits.recharts}`,
      );
  }
}
