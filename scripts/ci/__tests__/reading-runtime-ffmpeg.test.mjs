/**
 * Guard for the reading-advantage runtime image.
 *
 * The audio step needs ffprobe and ffmpeg. The runtime image is Alpine.
 * The Alpine ffmpeg package ships ffprobe. The runner stage must install
 * ffmpeg before the USER line. The runner stage runs as nextjs after that
 * line. An install after that line would not run as nextjs. The install
 * must come before that line.
 *
 * Track: article_generation_20261208, task 1.5 (Red).
 * Style follows docker-prune-frozen-install.test.mjs in this folder.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const DOCKERFILE_REL = "apps/reading-advantage/Dockerfile";
const RUNNER_MARKER = "FROM node:22-alpine AS runner";
const USER_MARKER = "USER nextjs";
const FFMPEG_INSTALL_RE = /RUN\s+apk add --no-cache[^\n]*\bffmpeg\b/;

/**
 * Read the runner stage text from the reading Dockerfile.
 *
 * @returns {string} The text after the runner stage line.
 */
function runnerStageText() {
  const text = readFileSync(join(REPO_ROOT, DOCKERFILE_REL), "utf8");
  const start = text.indexOf(RUNNER_MARKER);
  expect(start, `${DOCKERFILE_REL} has no line: ${RUNNER_MARKER}`).toBeGreaterThanOrEqual(0);
  return text.slice(start + RUNNER_MARKER.length);
}

describe("the reading-advantage runner stage", () => {
  it("installs ffmpeg with apk in the runner stage", () => {
    const runner = runnerStageText();
    expect(
      FFMPEG_INSTALL_RE.test(runner),
      `${DOCKERFILE_REL} runner stage has no apk ffmpeg install line`,
    ).toBe(true);
  });

  it("installs ffmpeg before the USER nextjs line", () => {
    const runner = runnerStageText();
    const install = runner.match(FFMPEG_INSTALL_RE);
    expect(
      install,
      `${DOCKERFILE_REL} runner stage has no apk ffmpeg install line`,
    ).not.toBeNull();
    const userAt = runner.indexOf(USER_MARKER);
    expect(
      userAt,
      `${DOCKERFILE_REL} runner stage has no line: ${USER_MARKER}`,
    ).toBeGreaterThanOrEqual(0);
    expect(install.index).toBeLessThan(userAt);
  });
});
