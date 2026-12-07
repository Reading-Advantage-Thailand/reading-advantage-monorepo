/**
 * Red (TS7 follow-up 8, real CI run 47791190858 on draft PR #11): the
 * kept-bcrypt rehash test needs an explicit timeout of at least 30000 ms.
 *
 * The test at `p50-signin-parity.test.ts:294` does a bcrypt verify, an
 * Argon2id hash, and an Argon2id verify. It exceeds the default 5000 ms
 * on the CI runner. The parser follows the packages/api timeout hygiene
 * guard. It finds the call end and reads the explicit timeout.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The p50 sign-in parity test file that this guard reads. */
const TARGET_REL =
  "apps/reading-advantage/__tests__/signin-parity/p50-signin-parity.test.ts";

/** The minimum explicit timeout for bcrypt and Argon2id tests. */
const MIN_TIMEOUT_MS = 30000;

/**
 * Find the index of the closing paren that matches the opener.
 * The function skips string literals and comments.
 * @param {string} text The source text.
 * @param {number} openIdx Index of the opening paren.
 * @returns {number} Index of the matching close paren, or -1.
 */
function matchingParen(text, openIdx) {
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
 * Extract the explicit timeout from a full test call text.
 * @param {string} callText The complete call text with the closing paren.
 * @returns {number|null} The timeout in ms, or null without one.
 */
function explicitTimeout(callText) {
  const options = callText.match(/\{\s*timeout\s*:\s*(\d+)\s*\}/);
  if (options) return Number(options[1]);
  const trailing = callText.match(/,\s*(\d+)\s*\)\s*;?\s*$/);
  if (trailing) return Number(trailing[1]);
  return null;
}

/**
 * Find bcrypt or Argon2id tests without an adequate explicit timeout.
 * @param {string} text The test source text.
 * @returns {number[]} Line numbers of the offending tests.
 */
function timeoutOffenders(text) {
  const offenders = [];
  for (const m of text.matchAll(/\bit\s*\(/g)) {
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = matchingParen(text, openIdx);
    if (closeIdx === -1) continue;
    const callText = text.slice(m.index, closeIdx + 1);
    const titleMatch = callText.match(/\bit\s*\(\s*["'`]([^"'`]+)["'`]/);
    const title = titleMatch ? titleMatch[1] : "";
    if (!title.includes("bcrypt") && !title.includes("Argon2id")) continue;
    const timeout = explicitTimeout(callText);
    if (timeout === null || timeout < MIN_TIMEOUT_MS) {
      offenders.push(text.slice(0, m.index).split("\n").length);
    }
  }
  return offenders;
}

describe("reading p50 bcrypt and Argon2id tests carry an explicit timeout", () => {
  it("negative control: the parser flags an untimed bcrypt test and passes timed forms", () => {
    const bad = `it("kept bcrypt rehashes", async () => { await verify(); });`;
    expect(timeoutOffenders(bad).length).toBe(1);
    const badShort = `it("kept bcrypt rehashes", async () => { await verify(); }, 5000);`;
    expect(timeoutOffenders(badShort).length).toBe(1);
    const goodNumber = `it("kept bcrypt rehashes", async () => { await verify(); }, 30000);`;
    expect(timeoutOffenders(goodNumber).length).toBe(0);
    const goodOptions = `it("an Argon2id password verifies", async () => { await verify(); }, { timeout: 60000 });`;
    expect(timeoutOffenders(goodOptions).length).toBe(0);
    const other = `it("a plain test", async () => { await verify(); });`;
    expect(timeoutOffenders(other).length).toBe(0);
  });

  it("RED: p50 bcrypt and Argon2id tests pass a timeout of at least 30000 ms", () => {
    const text = readFileSync(join(REPO_ROOT, TARGET_REL), "utf8");
    const offenders = timeoutOffenders(text);
    const locations = offenders
      .map((line) => `${TARGET_REL}:${line}`)
      .join(", ");
    expect(
      offenders.length,
      `bcrypt_or_argon2id_tests_without_timeout_count=${offenders.length} (${locations})`,
    ).toBe(0);
  });
});
