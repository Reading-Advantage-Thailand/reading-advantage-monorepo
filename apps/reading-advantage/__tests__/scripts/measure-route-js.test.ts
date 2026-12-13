/** @jest-environment node */
/**
 * Characterization test of measure-route-js.mjs. The script already exists, so these cases pass at once.
 * They prove the sums on a fixture build folder. They prove nothing about a real build.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const SCRIPT = resolve(__dirname, "../../scripts/measure-route-js.mjs");

type Row = { route: string; chunks: number; raw: number; gzip: number; hits: Record<string, number> };
type Script = {
  ROUTES: string[];
  LESSON_ROUTE: string;
  PHASE_MARKERS: Record<string, string>;
  GAME_MARKERS: Record<string, string>;
  entryChunks(manifestText: string): string[];
  routeChunks(dist: string, route: string, rootMain: string[]): string[];
  measureRoute(dist: string, route: string, rootMain: string[]): Row;
  lazyReport(dist: string, rootMain: string[]): { name: string; initial: number; whole: number }[];
  markerChunks(dist: string): Record<string, { raw: number; gzip: number }[]>;
  readRootMain(dist: string): string[];
  diffRows(a: Row[], b: Row[]): { route: string; rawDiff: number; gzipDiff: number }[];
};

const ROOT_MAIN = ["static/chunks/root.js"];
const ROUTE_CHUNK = "static/chunks/page.js";
const LAZY_CHUNK = "static/chunks/lazy.js";
// Text of each fixture chunk. The root chunk is shared by every route.
const CHUNKS: Record<string, string> = {
  [ROOT_MAIN[0]]: "root chunk ".repeat(50),
  [ROUTE_CHUNK]: "page chunk with Konva and recharts-wrapper ".repeat(40),
  [LAZY_CHUNK]: "lazy chunk with MuiRating __lodash_hash_undefined__ ".repeat(30),
};

let script: Script;
let tmpRoot: string;

beforeAll(async () => {
  script = (await import(SCRIPT)) as Script;
});

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "measure-route-js-"));
});

afterEach(() => {
  rmSync(tmpRoot, { recursive: true, force: true });
});

function write(dist: string, rel: string, text: string): void {
  const file = join(dist, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** Builds the text of a client reference manifest with one entry for each given chunk list. */
function manifestText(entries: Record<string, string[]>): string {
  return `globalThis.__RSC_MANIFEST = { "/page": ${JSON.stringify({ entryJSFiles: entries })} };`;
}

interface FixtureOptions {
  /** Chunk path that the lesson route lists besides the page chunk. */
  lessonExtra?: string;
  /** Route that gets no manifest file. */
  skipManifestOf?: string;
  /** Route whose manifest has no entryJSFiles. */
  emptyManifestOf?: string;
  /** Value of rootMainFiles. */
  rootMain?: string[] | null;
  /** Chunk file that is not written. */
  skipChunk?: string;
}

/** Writes a fixture dist folder with all nine routes and returns its path. */
function buildFixture(options: FixtureOptions = {}): string {
  const dist = join(tmpRoot, "dist");
  const rootMain = options.rootMain === undefined ? ROOT_MAIN : options.rootMain;
  if (rootMain !== null) write(dist, "build-manifest.json", JSON.stringify({ rootMainFiles: rootMain }));
  else write(dist, "build-manifest.json", JSON.stringify({}));
  for (const [chunk, text] of Object.entries(CHUNKS)) {
    if (chunk !== options.skipChunk) write(dist, chunk, text);
  }
  for (const route of script.ROUTES) {
    if (route === options.skipManifestOf) continue;
    const list = [`/_next/${ROUTE_CHUNK}`];
    if (route === script.LESSON_ROUTE && options.lessonExtra) list.push(`/_next/${options.lessonExtra}`);
    const text =
      route === options.emptyManifestOf
        ? "globalThis.__RSC_MANIFEST = { \"/page\": {} };"
        : manifestText({ "[project]/page": list, "[project]/dup": [`/_next/${ROUTE_CHUNK}`] });
    write(dist, join("server/app/[locale]/(student)", route, "page_client-reference-manifest.js"), text);
  }
  return dist;
}

function runCli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe("entryChunks", () => {
  it("returns unique chunk paths without the _next prefix", () => {
    const text = manifestText({ a: ["/_next/static/chunks/a.js", "/_next/static/chunks/b.js"], b: ["/_next/static/chunks/a.js"] });
    expect(script.entryChunks(text)).toEqual(["static/chunks/a.js", "static/chunks/b.js"]);
  });

  it("evaluates a manifest that builds the lists with helper calls", () => {
    const text = [
      "(() => {",
      'const s = ["/_next/static/chunks/a.js", "/_next/static/chunks/b.js"];',
      "const r = (...i) => i.map((x) => s[x]);",
      'const m = { entryJSFiles: { "[project]/page": r(0, 1), "[project]/none": null } };',
      '(globalThis.__RSC_MANIFEST ??= {})["/page"] = m;',
      "})();",
    ].join("\n");
    expect(script.entryChunks(text)).toEqual(["static/chunks/a.js", "static/chunks/b.js"]);
  });

  it("throws when no entryJSFiles exist", () => {
    expect(() => script.entryChunks('globalThis.__RSC_MANIFEST = { "/page": {} };')).toThrow("holds no entryJSFiles");
  });
});

describe("routeChunks", () => {
  it("joins the root chunks and the route chunks once each", () => {
    const dist = buildFixture({ lessonExtra: LAZY_CHUNK });
    expect(script.routeChunks(dist, script.LESSON_ROUTE, ROOT_MAIN)).toEqual([ROOT_MAIN[0], ROUTE_CHUNK, LAZY_CHUNK]);
    expect(script.routeChunks(dist, "student/dashboard", ROOT_MAIN)).toEqual([ROOT_MAIN[0], ROUTE_CHUNK]);
  });

  it("throws when the route manifest is missing", () => {
    const dist = buildFixture({ skipManifestOf: "student/read" });
    expect(() => script.routeChunks(dist, "student/read", ROOT_MAIN)).toThrow("missing manifest for route student/read");
  });
});

describe("measureRoute", () => {
  it("sums raw bytes, gzip bytes, and marker hits of the initial chunks", () => {
    const dist = buildFixture();
    const row = script.measureRoute(dist, "student/dashboard", ROOT_MAIN);
    const texts = [CHUNKS[ROOT_MAIN[0]], CHUNKS[ROUTE_CHUNK]];
    expect(row.chunks).toBe(2);
    expect(row.raw).toBe(texts.reduce((n, t) => n + Buffer.byteLength(t), 0));
    expect(row.gzip).toBe(texts.reduce((n, t) => n + gzipSync(Buffer.from(t), { level: 9 }).length, 0));
    expect(row.hits).toEqual({ konva: 1, muiRating: 0, lodash: 0, recharts: 1 });
  });

  it("throws when a listed chunk file is missing", () => {
    const dist = buildFixture({ skipChunk: ROUTE_CHUNK });
    expect(() => script.measureRoute(dist, "student/dashboard", ROOT_MAIN)).toThrow(`chunk file ${ROUTE_CHUNK} is missing`);
  });
});

describe("readRootMain", () => {
  it("reads the rootMainFiles list", () => {
    expect(script.readRootMain(buildFixture())).toEqual(ROOT_MAIN);
  });

  it("throws when the manifest is missing, has no list, or has an empty list", () => {
    expect(() => script.readRootMain(join(tmpRoot, "nothing"))).toThrow("missing");
    expect(() => script.readRootMain(buildFixture({ rootMain: null }))).toThrow("holds no rootMainFiles");
    rmSync(join(tmpRoot, "dist"), { recursive: true, force: true });
    expect(() => script.readRootMain(buildFixture({ rootMain: [] }))).toThrow("holds no rootMainFiles");
  });
});

describe("lazyReport", () => {
  const withMarkers = (): Record<string, string> => ({
    phase1: script.PHASE_MARKERS.phase1,
    magicDefense: script.GAME_MARKERS.magicDefense,
  });

  it("counts a marker in the whole build and not in the initial set when it lives in a lazy chunk", () => {
    const dist = buildFixture();
    write(dist, LAZY_CHUNK, `${CHUNKS[LAZY_CHUNK]} ${Object.values(withMarkers()).join(" ")}`);
    const rows = script.lazyReport(dist, ROOT_MAIN);
    expect(rows).toHaveLength(Object.keys(script.PHASE_MARKERS).length + Object.keys(script.GAME_MARKERS).length);
    expect(rows.find((r) => r.name === "phase1")).toEqual({ name: "phase1", initial: 0, whole: 1 });
    expect(rows.find((r) => r.name === "magicDefense")).toEqual({ name: "magicDefense", initial: 0, whole: 1 });
    expect(rows.find((r) => r.name === "phase2")).toEqual({ name: "phase2", initial: 0, whole: 0 });
  });

  it("counts a marker in the initial set when the lesson route lists the chunk", () => {
    const dist = buildFixture({ lessonExtra: LAZY_CHUNK });
    write(dist, LAZY_CHUNK, `${CHUNKS[LAZY_CHUNK]} ${script.PHASE_MARKERS.phase3}`);
    expect(script.lazyReport(dist, ROOT_MAIN).find((r) => r.name === "phase3")).toEqual({
      name: "phase3",
      initial: 1,
      whole: 1,
    });
  });

  it("throws when the lesson manifest is missing, or a lesson chunk is missing", () => {
    expect(() => script.lazyReport(buildFixture({ skipManifestOf: script.LESSON_ROUTE }), ROOT_MAIN)).toThrow(
      "missing manifest",
    );
    rmSync(join(tmpRoot, "dist"), { recursive: true, force: true });
    expect(() => script.lazyReport(buildFixture({ skipChunk: ROUTE_CHUNK }), ROOT_MAIN)).toThrow("is missing");
  });
});

describe("markerChunks", () => {
  it("lists the chunks that hold a marker, largest first, with raw and gzip bytes", () => {
    const dist = buildFixture();
    const result = script.markerChunks(dist);
    const page = Buffer.from(CHUNKS[ROUTE_CHUNK]);
    const lazy = Buffer.from(CHUNKS[LAZY_CHUNK]);
    expect(result.konva).toEqual([{ raw: page.length, gzip: gzipSync(page, { level: 9 }).length }]);
    expect(result.recharts).toHaveLength(1);
    expect(result.muiRating).toEqual([{ raw: lazy.length, gzip: gzipSync(lazy, { level: 9 }).length }]);
    expect(result.lodash).toHaveLength(1);
  });

  it("sorts several chunks by raw size, largest first", () => {
    const dist = buildFixture();
    write(dist, "static/chunks/big.js", `${CHUNKS[LAZY_CHUNK]}${CHUNKS[LAZY_CHUNK]}`);
    const raws = script.markerChunks(dist).muiRating.map((c) => c.raw);
    expect(raws).toHaveLength(2);
    expect(raws[0]).toBeGreaterThan(raws[1]);
  });
});

describe("diffRows", () => {
  it("returns the raw and gzip bytes of B minus A for each route", () => {
    const a = [{ route: "r1", chunks: 1, raw: 100, gzip: 50, hits: {} }, { route: "r2", chunks: 1, raw: 10, gzip: 5, hits: {} }];
    const b = [{ route: "r1", chunks: 1, raw: 90, gzip: 60, hits: {} }, { route: "r2", chunks: 1, raw: 10, gzip: 5, hits: {} }];
    expect(script.diffRows(a, b)).toEqual([
      { route: "r1", rawDiff: -10, gzipDiff: 10 },
      { route: "r2", rawDiff: 0, gzipDiff: 0 },
    ]);
  });
});

describe("command line", () => {
  it("prints the nine route rows for a good fixture", () => {
    const dist = buildFixture();
    const result = runCli([dist]);
    expect(result.status).toBe(0);
    const lines = result.stdout.trim().split("\n");
    expect(lines).toHaveLength(1 + script.ROUTES.length);
    expect(lines[1]).toMatch(/^student\/lesson\/\[articleId\] \| 2 \| \d+ \| \d+ \| 1\/0\/0\/1$/);
  });

  it.each([
    ["a missing manifest", { skipManifestOf: "student/sentences" }, "missing manifest for route student/sentences"],
    ["a manifest without entryJSFiles", { emptyManifestOf: "student/read" }, "holds no entryJSFiles"],
    ["an empty rootMainFiles", { rootMain: [] }, "holds no rootMainFiles"],
    ["a missing chunk file", { skipChunk: ROUTE_CHUNK }, "is missing"],
  ] as [string, FixtureOptions, string][])("exits 1 for %s", (_name, options, message) => {
    const result = runCli([buildFixture(options)]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  });

  it("exits 2 with a usage line when no dist folder is given", () => {
    expect(runCli([]).status).toBe(2);
  });

  it("--assert-lazy exits 1 when a marker is in the initial set", () => {
    const dist = buildFixture({ lessonExtra: LAZY_CHUNK });
    write(dist, LAZY_CHUNK, `${CHUNKS[LAZY_CHUNK]} ${script.PHASE_MARKERS.phase1}`);
    const result = runCli([dist, "--assert-lazy"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("lazy check failed");
    expect(result.stderr).toContain("phase1");
  });

  it("--assert-lazy exits 1 when a marker is in no chunk", () => {
    const result = runCli([buildFixture(), "--assert-lazy"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("lazy check failed");
  });

  it("--lazy prints the marker table and exits 0 even when a marker is initial", () => {
    const dist = buildFixture({ lessonExtra: LAZY_CHUNK });
    write(dist, LAZY_CHUNK, `${CHUNKS[LAZY_CHUNK]} ${script.PHASE_MARKERS.phase1}`);
    const result = runCli([dist, "--lazy"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("phase1 | 1 | 1");
  });

  it("--diff prints the second folder minus the first", () => {
    const first = buildFixture();
    const second = join(tmpRoot, "dist2");
    for (const [chunk, text] of Object.entries(CHUNKS)) write(second, chunk, text);
    write(second, ROUTE_CHUNK, `${CHUNKS[ROUTE_CHUNK]}extra`);
    write(second, "build-manifest.json", JSON.stringify({ rootMainFiles: ROOT_MAIN }));
    for (const route of script.ROUTES)
      write(
        second,
        join("server/app/[locale]/(student)", route, "page_client-reference-manifest.js"),
        manifestText({ "[project]/page": [`/_next/${ROUTE_CHUNK}`] }),
      );
    const result = runCli([first, "--diff", second]);
    expect(result.status).toBe(0);
    expect(result.stdout.split("\n")[1]).toMatch(/^student\/lesson\/\[articleId\] \| 5 \| -?\d+$/);
  });
});
