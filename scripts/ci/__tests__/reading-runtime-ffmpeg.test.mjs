/**
 * Guard for the reading-advantage runtime image.
 *
 * The audio step needs ffprobe and ffmpeg. The runtime image is Alpine.
 * The Alpine ffmpeg package ships ffprobe. The runner stage must install
 * ffmpeg before the USER line. The runner stage runs as nextjs after that
 * line. An install after that line would not run as nextjs. The install
 * must come before that line.
 *
 * The check matches an active RUN instruction only. A commented-out line
 * does not count. The check reads only the exact runner stage. That stage
 * starts at the runner FROM line. It ends at the next FROM line or at the
 * end of the file. The package token must be the whole word ffmpeg. The
 * token ffmpeg-libs does not count.
 *
 * Track: article_generation_20261208, task 1.5 (Red round 2, F2).
 * Style follows docker-prune-frozen-install.test.mjs in this folder.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const DOCKERFILE_REL = "apps/reading-advantage/Dockerfile";
const RUNNER_LINE = "FROM node:22-alpine AS runner";
const USER_LINE = "USER nextjs";

/**
 * Check if a Dockerfile installs the ffmpeg package in the runner stage.
 *
 * The install must be an active RUN apk line. It must sit inside the exact
 * runner stage. It must come before the USER nextjs line in that stage.
 *
 * @param {string} dockerfileText The full Dockerfile text.
 * @returns {boolean} True when the runner stage installs ffmpeg in time.
 */
export function runnerInstallsFfmpegBeforeUser(dockerfileText) {
  const lines = dockerfileText.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === RUNNER_LINE);
  if (start === -1) return false;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^\s*FROM\s+/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const stage = lines.slice(start + 1, end);
  const installAt = stage.findIndex((line) => isActiveFfmpegInstall(line));
  if (installAt === -1) return false;
  const userAt = stage.findIndex((line) => line.trim() === USER_LINE);
  if (userAt === -1) return false;
  return installAt < userAt;
}

/**
 * Check if one line is an active ffmpeg install instruction.
 *
 * @param {string} line One Dockerfile line.
 * @returns {boolean} True for an active RUN apk line with an ffmpeg token.
 */
function isActiveFfmpegInstall(line) {
  if (line.trimStart().startsWith("#")) return false;
  const match = line.match(/^\s*RUN\s+apk\s+add\s+--no-cache\b(.*)$/);
  if (!match) return false;
  const tokens = match[1].split(/\s+/).filter(Boolean);
  return tokens.some((token) => token.replace(/\\$/, "") === "ffmpeg");
}

const POSITIVE_FIXTURE = [
  "FROM node:22-alpine AS runner",
  "RUN apk add --no-cache ffmpeg",
  "USER nextjs",
].join("\n");

const COMMENTED_FIXTURE = [
  "FROM node:22-alpine AS runner",
  "# RUN apk add --no-cache ffmpeg",
  "USER nextjs",
].join("\n");

const BUILDER_STAGE_FIXTURE = [
  "FROM deps AS builder",
  "RUN apk add --no-cache ffmpeg",
  "FROM node:22-alpine AS runner",
  "USER nextjs",
].join("\n");

const LATER_STAGE_FIXTURE = [
  "FROM node:22-alpine AS runner",
  "USER nextjs",
  "FROM node:22-alpine AS later",
  "RUN apk add --no-cache ffmpeg",
].join("\n");

const FFMPEG_LIBS_FIXTURE = [
  "FROM node:22-alpine AS runner",
  "RUN apk add --no-cache ffmpeg-libs",
  "USER nextjs",
].join("\n");

describe("the reading-advantage runner stage", () => {
  it("installs ffmpeg with apk in the runner stage, before USER nextjs", () => {
    const text = readFileSync(join(REPO_ROOT, DOCKERFILE_REL), "utf8");
    expect(
      runnerInstallsFfmpegBeforeUser(text),
      `${DOCKERFILE_REL} runner stage has no active apk ffmpeg install before USER nextjs`,
    ).toBe(true);
  });
});

describe("the ffmpeg guard fixtures", () => {
  it("accepts an active install in the runner stage before USER", () => {
    expect(runnerInstallsFfmpegBeforeUser(POSITIVE_FIXTURE)).toBe(true);
  });

  it("rejects a commented-out RUN line", () => {
    expect(runnerInstallsFfmpegBeforeUser(COMMENTED_FIXTURE)).toBe(false);
  });

  it("rejects an install in the builder stage", () => {
    expect(runnerInstallsFfmpegBeforeUser(BUILDER_STAGE_FIXTURE)).toBe(false);
  });

  it("rejects an install in a later stage", () => {
    expect(runnerInstallsFfmpegBeforeUser(LATER_STAGE_FIXTURE)).toBe(false);
  });

  it("rejects ffmpeg-libs in place of ffmpeg", () => {
    expect(runnerInstallsFfmpegBeforeUser(FFMPEG_LIBS_FIXTURE)).toBe(false);
  });
});
