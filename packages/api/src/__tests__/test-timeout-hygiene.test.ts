/**
 * Red (TS7 follow-up 7, real CI run 47775144959 on draft PR #11): every test
 * in `no-google-routes.test.ts` that awaits a dynamic import of the auth
 * route graph (`await import("../routes/auth/index.js")`, literal or
 * variable-held) must pass an explicit timeout of at least 30000 ms.
 *
 * Finding A: the barrel-loading test at line 38 of that file uses the
 * default 5000 ms timeout. It imports a large route graph. It times out
 * on a cold CI runner. The guard parses the test source text. It does not
 * execute the route graph. It fails with the file and line of each
 * offending test.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(import.meta.dirname, "..");
const TARGET = resolve(SRC, "__tests__", "no-google-routes.test.ts");
const MIN_TIMEOUT_MS = 30000;

/**
 * Find the index of the closing delimiter matching the opener at `openIdx`.
 * The function skips string literals and comments.
 * @param text The source text.
 * @param openIdx Index of the opening `(`.
 * @returns Index of the matching `)`, or -1.
 */
function matchingParen(text: string, openIdx: number): number {
  let depth = 0;
  let i = openIdx;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      i++;
      while (i < text.length && text[i] !== quote) {
        if (text[i] === "\\") i++;
        i++;
      }
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      continue;
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 1;
    } else if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

/**
 * Extract the explicit vitest timeout from a full `it(...)` call text.
 * @param callText The complete call text including closing paren.
 * @returns The timeout in ms, or null when no explicit timeout is present.
 */
function explicitTimeout(callText: string): number | null {
  const options = callText.match(/\{\s*timeout\s*:\s*(\d+)\s*\}/);
  if (options) return Number(options[1]);
  const trailing = callText.match(/,\s*(\d+)\s*\)\s*;?\s*$/);
  if (trailing) return Number(trailing[1]);
  return null;
}

/**
 * Find tests that load the auth route graph without an adequate timeout.
 * @param text The test source text.
 * @returns Line numbers of offending tests.
 */
function routeTimeoutOffenders(text: string): number[] {
  const routeVars = new Set<string>();
  for (const m of text.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*["']([^"']*routes\/auth\/index\.js)["']/g)) {
    routeVars.add(m[1]);
  }
  const routeLoad = (body: string): boolean => {
    if (/import\(\s*["']\.\.\/routes\/auth\/index\.js["']\s*\)/.test(body)) return true;
    for (const name of routeVars) {
      if (new RegExp(`import\\(\\s*${name}\\s*\\)`).test(body)) return true;
    }
    return false;
  };
  const offenders: number[] = [];
  for (const m of text.matchAll(/\b(?:it|test)\s*\(/g)) {
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = matchingParen(text, openIdx);
    if (closeIdx === -1) continue;
    const callText = text.slice(m.index, closeIdx + 1);
    if (!routeLoad(callText)) continue;
    const timeout = explicitTimeout(callText);
    if (timeout === null || timeout < MIN_TIMEOUT_MS) {
      offenders.push(text.slice(0, m.index).split("\n").length);
    }
  }
  return offenders;
}

describe("api route-graph tests carry an explicit timeout", () => {
  it("negative control: the parser flags a route test without timeout and passes timed forms", () => {
    const bad = `it("a", async () => { const b = await import("../routes/auth/index.js"); });`;
    expect(routeTimeoutOffenders(bad).length).toBe(1);
    const badVar = `const barrel = "../routes/auth/index.js";
it("b", async () => { await import(barrel); });`;
    expect(routeTimeoutOffenders(badVar).length).toBe(1);
    const badShort = `it("c", async () => { await import("../routes/auth/index.js"); }, 5000);`;
    expect(routeTimeoutOffenders(badShort).length).toBe(1);
    const goodNumber = `it("d", async () => { const b = await import("../routes/auth/index.js"); }, 30000);`;
    expect(routeTimeoutOffenders(goodNumber).length).toBe(0);
    const goodOptions = `it("e", async () => { const b = await import("../routes/auth/index.js"); }, { timeout: 60000 });`;
    expect(routeTimeoutOffenders(goodOptions).length).toBe(0);
    const noRoute = `it("f", async () => { await import(file); });`;
    expect(routeTimeoutOffenders(noRoute).length).toBe(0);
  });

  it("RED: no-google-routes route-graph tests pass a timeout of at least 30000 ms", () => {
    const text = readFileSync(TARGET, "utf8");
    const offenders = routeTimeoutOffenders(text);
    expect(
      `route_import_without_timeout_count=${offenders.length} (lines ${offenders.join(", ")})`,
    ).toBe("route_import_without_timeout_count=0 (lines )");
  });
});
