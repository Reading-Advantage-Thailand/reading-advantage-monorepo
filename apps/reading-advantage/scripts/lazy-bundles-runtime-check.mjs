#!/usr/bin/env node
// Runtime check of the lazy lesson bundles (AC-7, test-strategy.md section 11).
// Run it against `next start` of a build, with the demo database of the strategy.
// Usage (from apps/reading-advantage):
//   node scripts/lazy-bundles-runtime-check.mjs --base http://localhost:3111 --dist .next/<label>
//     [--article <id>] [--user <id>] [--username demo-student-a1] [--password demo123] [--locale en]
// The script takes no database URL. It reaches the fixed throwaway container FIXTURE_CONTAINER through
// `docker exec -i <container> psql` (the docker command is podman with a docker front end). No database
// driver runs in this app. The container is started by the evidence steps with POSTGRES_PASSWORD=pw and
// no POSTGRES_DB, so psql uses the postgres database and the postgres role with trust auth inside the
// container. The script passes no password and reads or sets no PG* variable.
// It stops with exit 2 when it gets --db-url, a postgres URL argument, DATABASE_URL, DIRECT_DATABASE_URL, or any
// non-empty PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD, PGSERVICE, PGOPTIONS, PGSSLMODE, or PGPASSFILE.
// --base accepts only http or https on localhost, 127.0.0.1, or [::1].
// Environment fallbacks: LAZY_CHECK_BASE, LAZY_CHECK_DIST, LAZY_CHECK_ARTICLE, LAZY_CHECK_USER,
// LAZY_CHECK_USERNAME, LAZY_CHECK_PASSWORD.
// Cases: R1 (14 phases), R2 (four games), R3 (failed phase chunk, saved lesson),
// R4 (failed phase chunk, fresh lesson), R5 (failed game chunk).
// The script prints one line for each case and exits 1 when a case fails. It prints no credential.
/* global console, process, setTimeout, URL */
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium, request as playwrightRequest } from "@playwright/test";
import { GAME_MARKERS, PHASE_MARKERS, wholeBuildChunks } from "./measure-route-js.mjs";

const TIMEOUT_MS = 20_000;
const POLL_MS = 200;
const CHUNK_URL = /\/_next\/static\/chunks\/[^?]*\.js(\?.*)?$/;
// The boundary is an h2 with this exact text. A toast of a phase says "Something went wrong." with a period.
const BOUNDARY_TEXT = "Something went wrong";

// Exact English titles of locales/en.ts, keys pages.student.lessonPage.phaseNTitle.
const PHASE_TITLES = [
  "Introduction",
  "Preview Vocabulary",
  "First Reading with Audio",
  "Collect Vocabulary",
  "In-depth Reading",
  "Collect Sentences",
  "Multiple Choice Questions",
  "Short Answer Questions",
  "Vocabulary Practice - Flashcards",
  "Vocabulary Practice - Game Practice",
  "Sentence Practice - Flashcards",
  "Sentence Practice - Activity Selection",
  "Language Questions",
  "Lesson Summary",
];

// One entry for each game: the card title, the marker of measure-route-js.mjs, and the ready element.
const GAMES = [
  {
    name: "wizardZombie",
    title: "Wizard vs Zombie",
    marker: GAME_MARKERS.wizardZombie,
    ready: (page) => page.getByText("Ready to Cast").first(),
    readyLabel: "text Ready to Cast",
  },
  {
    name: "runeMatch",
    title: "Rune Match",
    marker: GAME_MARKERS.runeMatch,
    ready: (page) => page.getByTestId("rune-match-container").locator("canvas").first(),
    readyLabel: "canvas in rune-match-container",
  },
  {
    name: "dragonFlight",
    title: "Dragon Flight",
    marker: GAME_MARKERS.dragonFlight,
    ready: (page) => page.getByTestId("dragon-flight").getByText("Ready", { exact: true }).first(),
    readyLabel: "text Ready in dragon-flight",
  },
  {
    name: "magicDefense",
    title: "Magic Defense",
    marker: GAME_MARKERS.magicDefense,
    ready: (page) => page.getByRole("heading", { level: 2, name: "Defense Briefing", exact: true }),
    readyLabel: "heading Defense Briefing",
  },
];

/**
 * Reads the settings from the command line and the environment.
 * @param argv Command line words after the script path.
 * @param env Environment values.
 * @returns The settings. A missing required value stays undefined.
 */
export function parseArgs(argv, env = process.env) {
  const flag = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  return {
    base: flag("base") ?? env.LAZY_CHECK_BASE ?? "http://localhost:3111",
    dist: flag("dist") ?? env.LAZY_CHECK_DIST ?? ".next/bundle-phase3",
    article: flag("article") ?? env.LAZY_CHECK_ARTICLE,
    user: flag("user") ?? env.LAZY_CHECK_USER,
    username: flag("username") ?? env.LAZY_CHECK_USERNAME ?? "demo-student-a1",
    password: flag("password") ?? env.LAZY_CHECK_PASSWORD ?? "demo123",
    locale: flag("locale") ?? "en",
  };
}

const DEMO_USERNAME = "demo-student-a1";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const BASE_PROTOCOLS = new Set(["http:", "https:"]);
// Variables that name a database or change how a client connects. Any non-empty value stops the run.
const DATABASE_ENV_NAMES = [
  "DATABASE_URL",
  "DIRECT_DATABASE_URL",
  "PGHOST",
  "PGPORT",
  "PGDATABASE",
  "PGUSER",
  "PGPASSWORD",
  "PGSERVICE",
  "PGOPTIONS",
  "PGSSLMODE",
  "PGPASSFILE",
];

/** The one database target of the runtime check: the throwaway container of the evidence steps. */
export const FIXTURE_TARGET = Object.freeze({
  host: "localhost",
  port: 5544,
  database: "postgres",
  user: "postgres",
  password: "pw",
});

/** The fixed throwaway container in which the default client runs psql. It is not part of FIXTURE_TARGET. */
export const FIXTURE_CONTAINER = "ra-lazy-demo-db";

/**
 * Builds the docker exec arguments and rewrites $n placeholders into psql variables.
 * Values travel as `-v pn=<value>` arguments; psql quotes `:'pn'` into a SQL literal, so no value
 * is ever concatenated into the SQL text. A SELECT is wrapped in json_agg so one unaligned line
 * holds all rows as objects by column name; other statements return no rows.
 * @param text SQL text with $n placeholders.
 * @param params Ordered values for the placeholders.
 * @returns The psql stdin SQL, the child arguments, and whether the statement returns rows.
 */
export function psqlInvocation(text, params = []) {
  const select = /^\s*SELECT\b/i.test(text);
  let sql = text.replace(/\$(\d+)/g, (match, digits) => {
    const index = Number(digits) - 1;
    if (index >= params.length) throw new Error(`no value for placeholder ${match}`);
    return `:'p${digits}'`;
  });
  if (select) sql = `SELECT coalesce(json_agg(t), '[]') FROM (${sql}) t`;
  const assignments = params.map((value, index) => [`p${index + 1}`, value]);
  const args = [
    "exec", "-i", FIXTURE_CONTAINER,
    "psql", "-U", FIXTURE_TARGET.user, "-d", FIXTURE_TARGET.database,
    "-v", "ON_ERROR_STOP=1", "-A", "-t",
    ...assignments.flatMap(([name, value]) => ["-v", `${name}=${value}`]),
  ];
  return { sql, args, select };
}

/**
 * Returns the first line of psql stderr for an error message.
 * @param stderr The full stderr text.
 * @returns The first non-empty line, or an empty string.
 */
function stderrHead(stderr) {
  return String(stderr).trim().split("\n")[0] ?? "";
}

/**
 * Runs docker exec and returns psql's output and exit status.
 * The SQL goes to stdin because psql reads it with `-f -`.
 * @param input The child arguments, SQL for stdin, and environment.
 * @param input.args Arguments for docker.
 * @param input.stdin SQL text sent to psql on stdin.
 * @param input.env Environment for the child. It holds no PG* variable.
 * @returns The stdout text, stderr text, and exit code.
 */
function spawnDocker({ args, stdin, env }) {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", args, { env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => resolve({ stdout, stderr, code }));
    child.stdin.end(stdin);
  });
}

/**
 * Creates a database-shaped client that runs SQL through psql in the fixed container.
 * connect and end are no-ops because each query is one docker exec call. The fixed target's host and
 * port are unused: the exec route reaches the container directly, so only its user and database apply.
 * @param options Optional run function and environment.
 * @param options.run Runner that takes args, stdin, and env and resolves to output.
 * @param options.env Environment for the child; PG* and database URL variables are removed.
 * @returns The client with connect, query, and end.
 */
export function createPsqlClient({ run = spawnDocker, env = process.env } = {}) {
  const childEnv = {};
  for (const [key, value] of Object.entries(env)) {
    if (key.startsWith("PG") || key === "DATABASE_URL" || key === "DIRECT_DATABASE_URL") continue;
    childEnv[key] = value;
  }
  return {
    /** No-op: psql opens one connection per query. */
    async connect() {},
    /**
     * Runs one SQL statement through psql and returns its rows.
     * @param text SQL text with $n placeholders.
     * @param params Ordered values for the placeholders.
     * @returns The rows as objects by column name.
     * @throws When psql exits non-zero, with the head of stderr.
     */
    async query(text, params = []) {
      const { sql, args, select } = psqlInvocation(text, params);
      const { stdout, stderr, code } = await run({ args, stdin: `${sql}\n`, env: childEnv });
      if (code !== 0) throw new Error(`psql exited ${code}: ${stderrHead(stderr)}`);
      if (!select) return { rows: [] };
      const body = stdout.trim();
      return { rows: body === "" ? [] : JSON.parse(body) };
    },
    /** No-op: each query closed its own psql process. */
    async end() {},
  };
}

/**
 * Creates the default database client used when no database dependency is injected.
 * The config is accepted for contract parity; the exec route ignores host and port and reaches the
 * fixed container, so no password or PG* variable is needed.
 * @param config The fixed target config passed by main.
 * @param options Optional run and env overrides for tests.
 * @returns The psql client.
 */
export function createDefaultClient(config, options = {}) {
  void config;
  return createPsqlClient(options);
}

/**
 * Refuses any input that names a database or that could change the target. It reads no database.
 * @param input The raw command line words and the environment.
 * @param input.argv Command line words after the script path.
 * @param input.env Environment values.
 * @returns The settings of parseArgs.
 * @throws When a database URL argument or a database environment variable is present, or when the server is not local http or https.
 */
function validateRunInput({ argv, env }) {
  if (argv.some((word) => word === "--db-url" || word.startsWith("--db-url=") || /^postgres(ql)?:/i.test(word))) {
    throw new Error("the script takes no database URL: it uses only the fixed disposable target");
  }
  const named = DATABASE_ENV_NAMES.filter((name) => env[name]);
  if (named.length > 0) {
    throw new Error(`the environment must not name a database: unset ${named.join(", ")}`);
  }
  const cfg = parseArgs(argv, env);
  let server;
  try {
    server = new URL(cfg.base);
  } catch {
    throw new Error("the base URL must be a valid URL");
  }
  if (!BASE_PROTOCOLS.has(server.protocol) || !LOCAL_HOSTS.has(server.hostname)) {
    throw new Error("the runtime server must be http or https on localhost, 127.0.0.1, or [::1]");
  }
  return cfg;
}

/**
 * Refuses a run that could write outside the demo fixture. It runs before the first fixture write and reads no database.
 * @param input The raw command line words, the environment, the demo user row, and the article row.
 * @param input.argv Command line words after the script path.
 * @param input.env Environment values.
 * @param input.demoUser The users row of the demo username, or null when it is missing.
 * @param input.article The articles row of the fixture article, or null when it is missing.
 * @throws When the input names a database, when the server is not local, or when the demo user or the article is missing.
 */
export function validateFixtureSafety({ argv, env, demoUser, article }) {
  const cfg = validateRunInput({ argv, env });
  if (!demoUser || demoUser.username !== DEMO_USERNAME) {
    throw new Error(`demo user ${DEMO_USERNAME} not found in the database`);
  }
  if (cfg.username !== DEMO_USERNAME || (cfg.user && cfg.user !== demoUser.id)) {
    throw new Error(`the fixture must use the demo user ${DEMO_USERNAME}`);
  }
  if (!article || !article.id || (cfg.article && cfg.article !== article.id)) {
    throw new Error("the fixture article was not found in the database");
  }
}

/**
 * Lists the chunk files of the build that hold a marker.
 * @param chunks Entries of wholeBuildChunks, with a text field added.
 * @param marker The marker string.
 * @returns The chunk paths that hold the marker.
 */
export function filesWithMarker(chunks, marker) {
  return chunks.filter((c) => c.text.includes(marker)).map((c) => c.path);
}

/**
 * Finds the chunk files that hold both the target marker (set T) and a marker that the case needs on screen (set P).
 * @param chunks Entries of wholeBuildChunks, with a text field added.
 * @param targetMarker The marker of the chunk that the case blocks.
 * @param neededMarkers The markers of the units that must load before the failure.
 * @returns The shared chunk paths. An empty list means T and P are separate. A target in no chunk is shared by definition of a failed check, so it returns the text no-chunk.
 */
export function sharedChunkFiles(chunks, targetMarker, neededMarkers) {
  const target = filesWithMarker(chunks, targetMarker);
  if (target.length === 0) return ["no chunk holds the target marker"];
  const needed = new Set(neededMarkers.flatMap((m) => filesWithMarker(chunks, m)));
  return target.filter((f) => needed.has(f));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Builds the object that holds the database client and the lesson API of one user and article.
 * @param cfg Settings with a user id and an article id.
 * @param api API client with the login cookie.
 * @param database The database client factory.
 * @returns The fixture helpers and a close function.
 */
async function createFixture(cfg, api, database) {
  const db = database.createClient({ ...FIXTURE_TARGET });
  await db.connect();
  const path = `/api/v1/lesson/${cfg.user}?articleId=${cfg.article}`;
  const fixture = {
    setupPosts: 0,
    /** Reads the phase that GET returns. */
    async getPhase() {
      const res = await api.get(path);
      if (!res.ok()) throw new Error(`lesson GET failed with status ${res.status()}`);
      return (await res.json()).currentPhase;
    },
    /** Counts the lesson rows of the user and article. */
    async rowCount() {
      const res = await db.query(
        "SELECT count(*)::int AS n FROM lesson_records WHERE user_id = $1 AND article_id = $2",
        [cfg.user, cfg.article],
      );
      return res.rows[0].n;
    },
    /** Runs the scoped DELETE of one lesson. It sends no request to the lesson API. */
    async resetLesson() {
      await db.query("DELETE FROM lesson_records WHERE user_id = $1 AND article_id = $2", [cfg.user, cfg.article]);
    },
    /** Puts the lesson at phase n: reset, one setup POST, then PUT for phases 1 to n-1. */
    async positionLesson(n) {
      await fixture.resetLesson();
      const post = await api.post(path, { data: { phase: 1, status: 2, elapsedTime: 0 } });
      fixture.setupPosts++;
      if (!post.ok()) throw new Error(`setup POST failed with status ${post.status()}`);
      for (let k = 1; k < n; k++) {
        const put = await api.put(path, { data: { phase: k, status: 2, elapsedTime: 0 } });
        if (!put.ok()) throw new Error(`setup PUT of phase ${k} failed with status ${put.status()}`);
      }
      const got = await fixture.getPhase();
      if (got !== n) throw new Error(`positionLesson(${n}): GET returned ${got}`);
    },
    close: () => db.end(),
  };
  return fixture;
}

/**
 * Opens a new browser context and page with the login cookie.
 * The session counts lesson POST requests, keeps every chunk body, and can block a chunk.
 * @param browser The Playwright browser.
 * @param cfg Settings.
 * @param state Storage state with the login cookie.
 * @param targetMarker When set, the route aborts each chunk whose body holds this marker. It is installed before any navigation.
 * @returns The session object.
 */
async function openSession(browser, cfg, state, targetMarker) {
  const context = await browser.newContext({ storageState: state });
  const page = await context.newPage();
  const session = { context, page, posts: 0, aborts: 0, bodies: [], pending: [], consoleErrors: [], handler: null };
  const lessonPath = `/api/v1/lesson/${cfg.user}`;
  page.on("request", (req) => {
    if (req.method() === "POST" && new URL(req.url()).pathname === lessonPath) session.posts++;
  });
  page.on("response", (res) => {
    if (!CHUNK_URL.test(res.url())) return;
    session.pending.push(res.text().then((t) => void session.bodies.push(t), () => {}));
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") session.consoleErrors.push(msg.text());
  });
  if (targetMarker) {
    session.handler = async (route) => {
      let response;
      let body;
      try {
        response = await route.fetch();
        body = await response.body();
      } catch {
        await route.abort("failed");
        return;
      }
      if (body.toString("utf8").includes(targetMarker)) {
        session.aborts++;
        await route.abort("failed");
      } else {
        await route.fulfill({ response, body });
      }
    };
    await page.route(CHUNK_URL, session.handler);
  }
  return session;
}

/**
 * Removes the blocking route of a session.
 * @param session The session of openSession.
 */
async function removeRoute(session) {
  if (session.handler) await session.page.unroute(CHUNK_URL, session.handler);
  session.handler = null;
}

/**
 * Tests whether a received chunk body holds a marker, after every pending body is read.
 * @param session The session of openSession.
 * @param marker The marker string.
 * @returns True when a chunk body holds the marker.
 */
async function receivedMarker(session, marker) {
  await Promise.all(session.pending);
  return session.bodies.some((t) => t.includes(marker));
}

/**
 * Throws when the lesson POST count of a session differs from the count that the case lists.
 * @param session The session of openSession.
 * @param expected The number of POST requests that the case lists.
 */
function expectPosts(session, expected) {
  if (session.posts !== expected) throw new Error(`unexpected POST count: expected ${expected}, got ${session.posts}`);
}

/**
 * Waits until a locator is visible. It fails at once when the phase boundary shows (unless allowed) and at the timeout.
 * @param page The page.
 * @param locator The locator to wait for.
 * @param label The name of the selector, used in the failure text.
 * @param allowBoundary True when the boundary is the wanted view.
 */
async function waitVisible(page, locator, label, allowBoundary = false) {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await locator.first().isVisible()) return;
    if (!allowBoundary && (await boundaryOf(page).count()) > 0) {
      throw new Error(`boundary shown while waiting for ${label}`);
    }
    await sleep(POLL_MS);
  }
  const skeleton = await page.getByTestId("phase-skeleton").count();
  const area = page.getByTestId("lesson-phase-area");
  const blank = (await area.count()) === 0 || (await area.innerText()).trim() === "";
  throw new Error(`timeout ${TIMEOUT_MS / 1000}s: ${label} not visible (phase-skeleton ${skeleton}, blank view ${blank})`);
}

/**
 * Waits until the count of recorded aborts is 1 or more.
 * @param session The session of openSession.
 */
async function waitAbort(session) {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline && session.aborts === 0) await sleep(POLL_MS);
  if (session.aborts === 0) throw new Error("isolation failed: no request aborted");
}

const boundaryOf = (page) => page.getByRole("heading", { level: 2, name: BOUNDARY_TEXT, exact: true });
const areaOf = (page) => page.getByTestId("lesson-phase-area");
const headingOf = (page, n) => areaOf(page).getByRole("heading", { level: 1, name: PHASE_TITLES[n - 1], exact: true });
const boundaryTextOf = (page) => areaOf(page).getByRole("heading", { level: 2, name: BOUNDARY_TEXT, exact: true });
const reloadButtonOf = (page) => areaOf(page).getByRole("button", { name: "Reload lesson" });

/**
 * Opens the lesson page.
 * @param session The session of openSession.
 * @param cfg Settings.
 */
async function openLesson(session, cfg) {
  await session.page.goto(`${cfg.base}/${cfg.locale}/student/lesson/${cfg.article}`, { waitUntil: "domcontentloaded" });
}

/**
 * Throws when the loading fallback shows or the boundary text shows anywhere on the page.
 * @param page The page.
 * @param fallbackIds Test ids of loading fallbacks that must have count 0.
 */
async function expectLoaded(page, fallbackIds) {
  for (const id of fallbackIds) {
    if ((await page.getByTestId(id).count()) !== 0) throw new Error(`loading fallback ${id} is still shown`);
  }
  if ((await boundaryOf(page).count()) !== 0) throw new Error("boundary text is shown");
}

/**
 * Checks that the failed unit is in no chunk of a unit that the case needs. It throws the isolation failure.
 * @param chunks Entries of wholeBuildChunks, with text.
 * @param caseName The case name.
 * @param targetMarker The marker of the blocked unit.
 * @param neededMarkers The markers of the units that must load first.
 */
function requireIsolation(chunks, caseName, targetMarker, neededMarkers) {
  const shared = sharedChunkFiles(chunks, targetMarker, neededMarkers);
  if (shared.length > 0) throw new Error(`isolation failed: ${caseName} (shared: ${shared.join(", ")})`);
}

/**
 * R1: each of the 14 phases shows its own heading in the phase area, with the loading fallback gone.
 * @param env The run environment.
 * @returns The result line text.
 */
async function caseR1(env) {
  const failures = [];
  for (let n = 1; n <= 14; n++) {
    let session;
    try {
      await env.fixture.positionLesson(n);
      session = await openSession(env.browser, env.cfg, env.state);
      await openLesson(session, env.cfg);
      await waitVisible(session.page, headingOf(session.page, n), `heading "${PHASE_TITLES[n - 1]}" in lesson-phase-area`);
      await expectLoaded(session.page, ["phase-skeleton"]);
      if (!(await receivedMarker(session, PHASE_MARKERS[`phase${n}`]))) throw new Error("no received chunk holds the phase marker");
      expectPosts(session, 0);
    } catch (error) {
      failures.push(`phase ${n}: ${error.message}`);
    } finally {
      await session?.context.close();
    }
  }
  if (failures.length > 0) throw new Error(failures.join("; "));
  return "14 of 14 phases: heading visible, phase-skeleton 0, marker chunk received, browser POST 0 each";
}

/**
 * R2: each of the four games shows its own ready element after a click on its card.
 * @param env The run environment.
 * @returns The result line text.
 */
async function caseR2(env) {
  await env.fixture.positionLesson(10);
  const failures = [];
  for (const game of GAMES) {
    let session;
    try {
      session = await openSession(env.browser, env.cfg, env.state);
      await openLesson(session, env.cfg);
      await waitVisible(session.page, headingOf(session.page, 10), `heading "${PHASE_TITLES[9]}" in lesson-phase-area`);
      await areaOf(session.page).getByRole("heading", { level: 3, name: game.title, exact: true }).click();
      await waitVisible(session.page, game.ready(session.page), `ready element of ${game.name} (${game.readyLabel})`);
      await expectLoaded(session.page, ["game-loading"]);
      if (!(await receivedMarker(session, game.marker))) throw new Error("no received chunk holds the game marker");
      expectPosts(session, 0);
    } catch (error) {
      failures.push(`${game.name}: ${error.message}`);
    } finally {
      await session?.context.close();
    }
  }
  if (failures.length > 0) throw new Error(failures.join("; "));
  return "4 of 4 games: ready element visible, game-loading 0, marker chunk received, browser POST 0 each";
}

/**
 * R3: a failed phase chunk in a saved lesson reaches the boundary, and a reload recovers it.
 * @param env The run environment.
 * @returns The result line text.
 */
async function caseR3(env) {
  let k;
  for (let n = 3; n <= 14 && k === undefined; n++) {
    if (sharedChunkFiles(env.chunks, PHASE_MARKERS[`phase${n}`], [PHASE_MARKERS[`phase${n - 1}`]]).length === 0) k = n;
  }
  if (k === undefined) throw new Error("isolation failed: R3 (no phase from 3 to 14 has a chunk of its own)");
  const { fixture } = env;
  const setupBefore = fixture.setupPosts;
  await fixture.positionLesson(k);
  const session = await openSession(env.browser, env.cfg, env.state, PHASE_MARKERS[`phase${k}`]);
  try {
    await openLesson(session, env.cfg);
    await waitAbort(session);
    await waitVisible(session.page, reloadButtonOf(session.page), "button Reload lesson in lesson-phase-area", true);
    await waitVisible(session.page, boundaryTextOf(session.page), `text ${BOUNDARY_TEXT} in lesson-phase-area`, true);
    if (await headingOf(session.page, k).first().isVisible()) throw new Error(`heading of phase ${k} is visible under the boundary`);
    if (!session.consoleErrors.some((t) => t.includes("Failed to prefetch lesson phase"))) {
      throw new Error("the prefetch did not report a failure");
    }
    expectPosts(session, 0);
    const before = await fixture.getPhase();
    if (before !== k) throw new Error(`GET after the failure returned ${before}, expected ${k}`);
    const aborts = session.aborts;
    await removeRoute(session);
    await reloadButtonOf(session.page).click();
    await waitVisible(session.page, headingOf(session.page, k), `heading "${PHASE_TITLES[k - 1]}" after reload`);
    await expectLoaded(session.page, ["phase-skeleton"]);
    const after = await fixture.getPhase();
    if (after !== k) throw new Error(`GET after the reload returned ${after}, expected ${k}`);
    expectPosts(session, 0);
    return `K=${k}: aborts ${aborts}, boundary shown, browser POST 0, setup POST ${fixture.setupPosts - setupBefore}, GET ${before} after failure, GET ${after} and heading visible after reload`;
  } finally {
    await session.context.close();
  }
}

/**
 * R4: a failed phase 2 chunk in a fresh lesson. Start sends the first POST, the boundary shows, and a reload resumes phase 1.
 * @param env The run environment.
 * @returns The result line text.
 */
async function caseR4(env) {
  requireIsolation(env.chunks, "R4", PHASE_MARKERS.phase2, [PHASE_MARKERS.phase1]);
  const { fixture } = env;
  const setupBefore = fixture.setupPosts;
  await fixture.resetLesson();
  const start = await fixture.getPhase();
  const rows = await fixture.rowCount();
  if (start !== 1 || rows !== 0) throw new Error(`fresh lesson: GET ${start}, rows ${rows}, expected GET 1 and rows 0`);
  const session = await openSession(env.browser, env.cfg, env.state, PHASE_MARKERS.phase2);
  try {
    await openLesson(session, env.cfg);
    await waitVisible(session.page, headingOf(session.page, 1), `heading "${PHASE_TITLES[0]}" in lesson-phase-area`);
    await waitAbort(session);
    expectPosts(session, 0);
    await areaOf(session.page).getByRole("button", { name: "Start Lesson" }).click();
    await waitVisible(session.page, boundaryTextOf(session.page), `text ${BOUNDARY_TEXT} in lesson-phase-area`, true);
    await waitVisible(session.page, reloadButtonOf(session.page), "button Reload lesson in lesson-phase-area", true);
    if (await headingOf(session.page, 1).first().isVisible()) throw new Error("heading of phase 1 is visible under the boundary");
    expectPosts(session, 1);
    const aborts = session.aborts;
    const getAfter = await fixture.getPhase();
    const rowsAfter = await fixture.rowCount();
    if (getAfter !== 1 || rowsAfter !== 1) throw new Error(`after the failure: GET ${getAfter}, rows ${rowsAfter}, expected GET 1 and rows 1`);
    await removeRoute(session);
    await reloadButtonOf(session.page).click();
    await waitVisible(session.page, headingOf(session.page, 1), `heading "${PHASE_TITLES[0]}" after reload`);
    await expectLoaded(session.page, ["phase-skeleton"]);
    const getReload = await fixture.getPhase();
    if (getReload !== 1) throw new Error(`GET after the reload returned ${getReload}, expected 1`);
    expectPosts(session, 1);
    return `aborts ${aborts}, browser POST 1, setup POST ${fixture.setupPosts - setupBefore}, GET ${start} before Start, GET ${getAfter} and rows ${rowsAfter} after failure, GET ${getReload} and phase 1 heading after reload`;
  } finally {
    await session.context.close();
  }
}

/**
 * R5: a failed game chunk reaches the boundary. The first game that passes the isolation check is used.
 * @param env The run environment.
 * @returns The result line text.
 */
async function caseR5(env) {
  const game = GAMES.find((g) => sharedChunkFiles(env.chunks, g.marker, [PHASE_MARKERS.phase10]).length === 0);
  if (!game) throw new Error("isolation failed: R5 (no game has a chunk apart from phase 10)");
  const { fixture } = env;
  const setupBefore = fixture.setupPosts;
  await fixture.positionLesson(10);
  const session = await openSession(env.browser, env.cfg, env.state, game.marker);
  try {
    await openLesson(session, env.cfg);
    await waitVisible(session.page, headingOf(session.page, 10), `heading "${PHASE_TITLES[9]}" in lesson-phase-area`);
    await areaOf(session.page).getByRole("heading", { level: 3, name: game.title, exact: true }).click();
    await waitAbort(session);
    await waitVisible(session.page, boundaryTextOf(session.page), `text ${BOUNDARY_TEXT} in lesson-phase-area`, true);
    expectPosts(session, 0);
    const got = await fixture.getPhase();
    if (got !== 10) throw new Error(`GET after the failure returned ${got}, expected 10`);
    return `game ${game.name}: aborts ${session.aborts}, boundary shown, browser POST 0, setup POST ${fixture.setupPosts - setupBefore}, GET ${got}`;
  } finally {
    await session.context.close();
  }
}

/**
 * Builds the API client of the runtime check. The Playwright request context opens at login.
 * @param base The base URL of the runtime server.
 * @returns The client with login, get, post, put, delete, and dispose.
 */
function createApiClient(base) {
  let context;
  return {
    /** Logs in and returns the storage state with the login cookie. */
    async login({ username, password }) {
      context = await playwrightRequest.newContext({ baseURL: base });
      const login = await context.post("/api/auth/login", { data: { username, password } });
      if (!login.ok()) throw new Error(`login failed with status ${login.status()}`);
      return context.storageState();
    },
    get: (path, options) => context.get(path, options),
    post: (path, options) => context.post(path, options),
    put: (path, options) => context.put(path, options),
    delete: (path, options) => context.delete(path, options),
    /** Closes the request context when it opened. */
    dispose: async () => context?.dispose(),
  };
}

/**
 * Runs the five cases and prints one line for each.
 * @param env The run environment with the settings, the login state, the browser, and the fixture.
 * @returns The number of failed cases.
 */
async function runAllCases(env) {
  const chunks = wholeBuildChunks(env.cfg.dist).map((c) => ({ path: c.path, text: c.buf.toString("utf8") }));
  const caseEnv = { ...env, chunks };
  const cases = [
    ["R1", caseR1],
    ["R2", caseR2],
    ["R3", caseR3],
    ["R4", caseR4],
    ["R5", caseR5],
  ];
  let failed = 0;
  for (const [name, run] of cases) {
    try {
      console.log(`PASS ${name} ${await run(caseEnv)}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name} ${error.message}`);
    }
  }
  return failed;
}

/**
 * Runs the runtime check against the fixed disposable database.
 * The settings come only from argv and env. Every database client gets a copy of FIXTURE_TARGET.
 * @param input The command line words, the environment, and the injected dependencies.
 * @param input.argv Command line words after the script path.
 * @param input.env Environment values.
 * @param input.deps Optional replacements: database.createClient, api (login, get, post, put, delete, dispose), browser.launch, and runCases.
 * @returns The process exit code: 0 when every case passed, 1 otherwise, 2 for a setup error.
 */
export async function main({ argv = [], env = {}, deps = {} } = {}) {
  let cfg;
  try {
    // Refuse database input and a remote server before the first database connection.
    cfg = validateRunInput({ argv, env });
  } catch (error) {
    console.error(`runtime check stopped: ${error.message}`);
    return 2;
  }
  const database = deps.database ?? { createClient: createDefaultClient };
  const api = deps.api ?? createApiClient(cfg.base);
  const browserLauncher = deps.browser ?? chromium;
  const runCases = deps.runCases ?? runAllCases;
  let browser;
  let fixture;
  let failed = 0;
  try {
    // Read the demo user and the article, then validate them before login and before the first write.
    const probe = database.createClient({ ...FIXTURE_TARGET });
    await probe.connect();
    let demoUser;
    let article;
    try {
      demoUser = (await probe.query("SELECT id, username FROM users WHERE username = $1", [DEMO_USERNAME])).rows[0] ?? null;
      article = cfg.article
        ? (await probe.query("SELECT id FROM articles WHERE id = $1", [cfg.article])).rows[0] ?? null
        : (await probe.query("SELECT id FROM articles ORDER BY title, id LIMIT 1")).rows[0] ?? null;
    } finally {
      await probe.end();
    }
    validateFixtureSafety({ argv, env, demoUser, article });
    cfg.article = article.id;
    cfg.user = demoUser.id;
    const state = await api.login({ username: cfg.username, password: cfg.password });
    browser = await browserLauncher.launch();
    console.log(`lazy-bundles runtime check: base ${cfg.base}, dist ${cfg.dist}, article ${cfg.article}, user ${cfg.user}`);
    fixture = await createFixture(cfg, api, database);
    failed = (await runCases({ cfg, state, browser, fixture })) ?? 0;
    await fixture.resetLesson();
  } catch (error) {
    console.error(`runtime check stopped: ${error.message}`);
    return 2;
  } finally {
    await fixture?.close();
    await browser?.close();
    await api.dispose();
  }
  console.log(failed === 0 ? "RESULT: 5 of 5 cases passed" : `RESULT: ${failed} of 5 cases failed`);
  return failed === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main({ argv: process.argv.slice(2), env: process.env }));
}
