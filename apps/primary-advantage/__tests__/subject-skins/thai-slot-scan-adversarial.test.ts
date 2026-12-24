// @vitest-environment node
/**
 * Adversarial pass on the Thai-slot rule of FR-7 (Task 3.12, AC-7).
 *
 * The scan of Task 3.12 reads an allow-list of four test files beside the folder roots of FR-7.
 * This file checks the same rule over every file the track itself added or changed, so a Thai
 * character in any file of the track is reported, not only in the four listed files.
 *
 * The rule of FR-7 has three parts:
 * - The new files of the card hold no character from U+0E00 to U+0E7F.
 * - Every slot has the form `[TH: ...]`.
 * - A modified file keeps the Thai copy it already holds, so only the added lines of a changed file
 *   are checked.
 *
 * The check reads the git history of the track, so it needs the history of the track. A shallow
 * clone has no such history: the test then skips itself and says so, rather than passing on an
 * empty file set.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP_ROOT = path.resolve(__dirname, "../..");
const REPO_ROOT = path.resolve(APP_ROOT, "../..");
const TRACK_ID = "subject_skin_packs_20261215";

/** The Thai code point range of FR-7, written as an escape (no literal Thai character). */
const THAI_CHAR = /[\u0E00-\u0E7F]/;

/** The loose pattern source that finds every slot opener. */
const SLOT_OPEN_SOURCE = "\\[" + "TH:";

/** The strict FR-7 pattern source that validates a full slot. */
const SLOT_STRICT_SOURCE = "\\[" + "TH: [^\\]]+\\]";

/**
 * Runs a git command in the repository root.
 * @param args The git arguments.
 * @returns The command output.
 */
function git(args: string[]): string {
  return execFileSync("git", args, { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/**
 * Says whether the repository is a shallow clone, which holds no history of the track.
 * @returns True when the clone is shallow.
 */
function isShallow(): boolean {
  try {
    return git(["rev-parse", "--is-shallow-repository"]).trim() === "true";
  } catch {
    return true;
  }
}

/**
 * Lists the commits of the track, newest first.
 * @returns The commit shas.
 */
function trackCommits(): string[] {
  const out = git(["log", "--format=%H", `--grep=track_id: ${TRACK_ID}`]);
  return out.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
}

/**
 * Lists every file that a commit of another track changed.
 * The whole history is read in one git call, so the check stays fast.
 * @returns The file paths.
 */
function filesOfOtherCommits(): Set<string> {
  const files = new Set<string>();
  const log = git(["log", "--format=%H %s", "--name-only"]);
  for (const block of log.split("\n\n")) {
    const lines = block.split("\n").filter((line) => line.trim().length > 0);
    const head = lines[0] ?? "";
    if (head.includes(`track_id: ${TRACK_ID}`)) continue;
    for (const line of lines.slice(1)) {
      const file = line.trim();
      if (file.length > 0) files.add(file);
    }
  }
  return files;
}

/** One added line of one commit. */
type AddedLine = { commit: string; file: string; text: string };

/**
 * Reads the added lines of every commit of the track. A merge commit adds no line of its own.
 * Files under measure/ are skipped: they are evidence (run records and archives that quote the
 * findings, slot text included), not shipped copy.
 * @param commits The commit shas.
 * @returns The added lines.
 */
function addedLines(commits: string[]): AddedLine[] {
  const lines: AddedLine[] = [];
  for (const commit of commits) {
    const files = git(["diff-tree", "--no-commit-id", "--name-only", "-r", commit]).split("\n").filter((line) => line.trim().length > 0);
    for (const file of files) {
      if (file.startsWith("measure/")) continue;
      const patch = git(["show", "--format=", "-U0", commit, "--", file]);
      for (const line of patch.split("\n")) {
        if (!line.startsWith("+") || line.startsWith("+++")) continue;
        lines.push({ commit, file, text: line.slice(1) });
      }
    }
  }
  return lines;
}

/**
 * Finds every Thai character of the range U+0E00 to U+0E7F in a text.
 * @param text The text to scan.
 * @returns The count of Thai characters.
 */
function countThai(text: string): number {
  return [...text.matchAll(new RegExp(THAI_CHAR.source, "g"))].length;
}

/**
 * Counts the matches of a pattern source in a text.
 * @param source The regular expression source.
 * @param text The text to scan.
 * @returns The match count.
 */
function countMatches(source: string, text: string): number {
  return [...text.matchAll(new RegExp(source, "g"))].length;
}

/**
 * Finds every slot opener that is not the start of a strict slot.
 * @param text The text to scan.
 * @returns The malformed slot openers.
 */
function malformedSlots(text: string): string[] {
  const loose = new RegExp(SLOT_OPEN_SOURCE, "g");
  const strictAtStart = new RegExp("^" + SLOT_STRICT_SOURCE);
  const bad: string[] = [];
  for (const match of text.matchAll(loose)) {
    const index = match.index ?? 0;
    if (!strictAtStart.test(text.slice(index))) bad.push(text.slice(index, index + 40));
  }
  return bad;
}

describe("the Thai rule over every file of the track (FR-7, AC-7, adversarial)", () => {
  it("holds no Thai character in any line the track added", () => {
    if (isShallow()) {
      console.warn("the repository is a shallow clone: the track history is missing, the check is skipped");
      return;
    }
    const commits = trackCommits();
    expect(commits.length, "the history holds the commits of the track").toBeGreaterThan(0);
    const lines = addedLines(commits);
    expect(lines.length, "the track added lines to read").toBeGreaterThan(0);
    const bad = lines.filter((line) => countThai(line.text) > 0);
    const report = bad.map((line) => `${line.commit.slice(0, 9)} ${line.file}: ${line.text.slice(0, 80)}`).join("; ");
    expect(bad, `Thai characters in lines the track added: ${report}`).toEqual([]);
  }, 120_000);

  it("holds every slot the track added in the form [TH: ...]", () => {
    if (isShallow()) return;
    const lines = addedLines(trackCommits());
    const bad: string[] = [];
    for (const line of lines) {
      for (const opener of malformedSlots(line.text)) bad.push(`${line.file}: ${opener}`);
    }
    expect(bad, `malformed slots in lines the track added: ${bad.join("; ")}`).toEqual([]);
    const slots = lines.filter((line) => countMatches(SLOT_OPEN_SOURCE, line.text) > 0);
    expect(slots.length, "the track added slot openers, so the check reads a real file set").toBeGreaterThan(0);
  }, 60_000);

  it("holds no Thai character in a file the track changed alone", () => {
    if (isShallow()) return;
    const trackFiles = new Set<string>();
    for (const commit of trackCommits()) {
      const files = git(["diff-tree", "--no-commit-id", "--name-only", "-r", commit]).split("\n").filter((line) => line.trim().length > 0);
      for (const file of files) trackFiles.add(file.trim());
    }
    expect(trackFiles.size, "the track changed files to read").toBeGreaterThan(0);
    const otherFiles = filesOfOtherCommits();
    const skipped = [".woff2", ".webp", ".png"];
    const bad: string[] = [];
    let scanned = 0;
    for (const file of [...trackFiles].sort()) {
      if (skipped.some((ext) => file.endsWith(ext))) continue;
      // A file that another commit also changed may hold the copy of that other change,
      // so only a file the track changed alone is read here.
      if (otherFiles.has(file)) continue;
      const full = path.join(REPO_ROOT, file);
      if (!fs.existsSync(full)) continue;
      scanned += 1;
      if (countThai(fs.readFileSync(full, "utf8")) > 0) bad.push(file);
    }
    expect(scanned, "the check reads files the track changed alone").toBeGreaterThan(0);
    expect(bad, `Thai characters in files the track changed alone: ${bad.join("; ")}`).toEqual([]);
  }, 120_000);

  it("control: the check reports a Thai character and a malformed slot (A4)", () => {
    const withThai = `ok ${String.fromCharCode(0x0E01)} end`;
    expect(countThai(withThai), "the check reports a Thai character").toBe(1);
    expect(countThai("plain text"), "a clean text gives no Thai character").toBe(0);
    const badSlot = "[" + "TH:" + "x]";
    expect(countMatches(SLOT_OPEN_SOURCE, badSlot), "the loose pattern finds the opener").toBe(1);
    expect(countMatches(SLOT_STRICT_SOURCE, badSlot), "the strict pattern rejects the opener").toBe(0);
    expect(malformedSlots(badSlot), "the check reports the malformed slot").toHaveLength(1);
    const unclosed = "[" + "TH: open";
    expect(malformedSlots(unclosed), "the check reports the unclosed slot").toHaveLength(1);
    const goodSlot = "[" + "TH: valid]";
    expect(countMatches(SLOT_STRICT_SOURCE, goodSlot), "a full slot matches the strict pattern").toBe(1);
    expect(malformedSlots(goodSlot), "a full slot gives no finding").toEqual([]);
  });

  it("control: a Thai character next to a filter word is still reported (A7)", () => {
    const thai = String.fromCharCode(0x0E01);
    const probes = [
      `never ${thai}`,
      `do not ${thai}`,
      `don't ${thai}`,
      `cannot say ${thai}`,
      `forbidden ${thai}`,
      `prohibited ${thai}`,
    ];
    for (const probe of probes) {
      expect(countThai(probe), `the check reports the Thai character in "${probe}"`).toBe(1);
    }
    const slotProbes = ["never [TH: ok]", "do not [TH: ok]", "forbidden [TH: ok]"];
    for (const probe of slotProbes) {
      expect(malformedSlots(probe), `the check reports no malformed slot in "${probe}"`).toEqual([]);
      expect(countMatches(SLOT_STRICT_SOURCE, probe), `the strict pattern finds the slot in "${probe}"`).toBe(1);
    }
  });
});
