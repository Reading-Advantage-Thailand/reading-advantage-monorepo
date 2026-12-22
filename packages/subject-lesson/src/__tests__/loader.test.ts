import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import {
  INVALID_JSON_FIXTURE,
  markerLessonFixture,
  oldStyleLessonFixture,
  readyLessonFixture,
} from "./fixtures/loader-fixture";

/**
 * The loader, errors and contract modules are loaded inside each row with a
 * dynamic import whose specifier is a variable. A literal specifier is resolved
 * during the transform, and a missing module would then fail the whole file as
 * one unit, so no row could report its own reason.
 */
type LoaderModule = typeof import("../loader");
type LoadInput = Parameters<LoaderModule["loadLesson"]>[0];

const LOADER_SPECIFIER = "../loader";

/** Loads `src/loader.ts`, or fails this row with the load error. */
async function loader(): Promise<LoaderModule> {
  try {
    return (await import(/* @vite-ignore */ LOADER_SPECIFIER)) as LoaderModule;
  } catch (error) {
    throw new Error(
      `src/loader.ts did not load (the Red state has no loader): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Runs the loader and returns the named error it threw. */
async function loadError(input: LoadInput): Promise<Error & { code?: unknown }> {
  const { loadLesson } = await loader();
  try {
    await loadLesson(input);
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    return error as Error & { code?: unknown };
  }
  throw new Error("loadLesson resolved, but this row expects a named error");
}

/** A validated Science envelope, as the loader returns it. */
type LoadedEnvelope = {
  meta: { book: string; title: string };
  release: { label: string };
  lesson: {
    lesson_shape: string;
    lesson_title: { en: string; th: string };
    steps: Array<{ objectives: string[] }>;
  };
};

let workspaceRoot = "";
let contentDir = "";
let outsideDir = "";
let bookDir = "";

beforeAll(async () => {
  workspaceRoot = await mkdtemp(join(tmpdir(), "subject-lesson-loader-"));
  contentDir = join(workspaceRoot, "content");
  bookDir = join(contentDir, "p3-b1");
  await mkdir(bookDir, { recursive: true });

  await writeFile(
    join(bookDir, "ready.json"),
    JSON.stringify(readyLessonFixture),
    "utf8",
  );
  await writeFile(
    join(bookDir, "s-01.json"),
    JSON.stringify(readyLessonFixture),
    "utf8",
  );
  await writeFile(
    join(bookDir, "s01.json"),
    JSON.stringify(markerLessonFixture),
    "utf8",
  );
  await writeFile(
    join(bookDir, "old.json"),
    JSON.stringify(oldStyleLessonFixture),
    "utf8",
  );
  await writeFile(join(bookDir, "broken.json"), INVALID_JSON_FIXTURE, "utf8");
  await writeFile(
    join(bookDir, "custom.json"),
    JSON.stringify({ marker: "FIXTURE-custom-schema" }),
    "utf8",
  );

  // A valid lesson at the content root: a traversal that leaves the book folder
  // finds this file unless the loader rejects the id first.
  await writeFile(
    join(contentDir, "secret.json"),
    JSON.stringify(readyLessonFixture),
    "utf8",
  );

  // A valid lesson outside contentDir, reachable only through a symbolic link.
  outsideDir = join(workspaceRoot, "outside");
  await mkdir(outsideDir, { recursive: true });
  await writeFile(
    join(outsideDir, "s01.json"),
    JSON.stringify(readyLessonFixture),
    "utf8",
  );
  await symlink(join(outsideDir, "s01.json"), join(bookDir, "linked.json"));
  await symlink(outsideDir, join(contentDir, "linked-book"));
});

afterAll(async () => {
  if (workspaceRoot !== "") {
    await rm(workspaceRoot, { recursive: true, force: true });
  }
});

describe("S3 private lesson loader", () => {
  it("loads a lesson from the given contentDir", async () => {
    const { loadLesson } = await loader();
    const result = (await loadLesson({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "ready",
    })) as unknown as LoadedEnvelope;
    expect(result.lesson.lesson_shape).toBe("science-12");
    expect(result.lesson.steps).toHaveLength(12);
    expect(result.meta.title).toBe(readyLessonFixture.meta.title);
  });

  it("accepts lowercase letters, digits and hyphens in ids", async () => {
    const { loadLesson } = await loader();
    const result = (await loadLesson({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "s-01",
    })) as unknown as LoadedEnvelope;
    expect(result.lesson.lesson_shape).toBe("science-12");
  });

  it("gives a named missing_source error when the file is absent", async () => {
    const error = await loadError({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "absent",
    });
    expect(error.code).toBe("missing_source");
  });

  it("gives a named invalid_json error for a non-JSON file", async () => {
    const error = await loadError({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "broken",
    });
    expect(error.code).toBe("invalid_json");
  });

  it("gives contract_error naming the failing path for an old-style lesson", async () => {
    const error = await loadError({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "old",
    });
    expect(error.code).toBe("contract_error");
    expect(error.message).toContain("steps[0].visual");
  });

  it("gives not_ready in release mode for a lesson with markers", async () => {
    const error = await loadError({
      contentDir,
      mode: "release",
      book: "p3-b1",
      lesson: "s01",
    });
    expect(error.code).toBe("not_ready");
  });

  it("loads a lesson with markers in demo mode", async () => {
    const { loadLesson } = await loader();
    const result = (await loadLesson({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "s01",
    })) as unknown as LoadedEnvelope;
    expect(result.lesson.steps).toHaveLength(12);
    expect(result.lesson.lesson_title.th).toMatch(/^\[TH: .*\]$/s);
  });

  it("rejects a lesson id with a path separator", async () => {
    const cases: Array<{ book: string; lesson: string }> = [
      { book: "p3-b1", lesson: "../secret" },
      { book: "a/b", lesson: "s01" },
      { book: "p3-b1", lesson: "s01\\x" },
      { book: "a\\b", lesson: "s01" },
    ];
    for (const ids of cases) {
      const error = await loadError({
        contentDir,
        mode: "demo",
        ...ids,
      });
      expect(error.code).toBe("invalid_path");
    }
  });

  it("rejects empty, uppercase, NUL and absolute ids", async () => {
    const cases: Array<{ book: string; lesson: string }> = [
      { book: "", lesson: "s01" },
      { book: "p3-b1", lesson: "" },
      { book: "P3-B1", lesson: "s01" },
      { book: "p3-b1", lesson: "S01" },
      { book: "p3-b1", lesson: "s01\u0000" },
      { book: "p3-b1\u0000", lesson: "s01" },
      { book: "/p3-b1", lesson: "s01" },
      { book: "p3-b1", lesson: "/s01" },
    ];
    for (const ids of cases) {
      const error = await loadError({
        contentDir,
        mode: "demo",
        ...ids,
      });
      expect(error.code).toBe("invalid_path");
    }
  });

  it("refuses a symbolic link that leaves contentDir", async () => {
    const fileLink = await loadError({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "linked",
    });
    expect(fileLink.code).toBe("invalid_path");

    const dirLink = await loadError({
      contentDir,
      mode: "demo",
      book: "linked-book",
      lesson: "s01",
    });
    expect(dirLink.code).toBe("invalid_path");
  });

  it("passes the step objectives through unchanged", async () => {
    const { loadLesson } = await loader();
    const result = (await loadLesson({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "ready",
    })) as unknown as LoadedEnvelope;
    result.lesson.steps.forEach((step, index) => {
      expect(step.objectives).toEqual(
        readyLessonFixture.lesson.steps[index].objectives,
      );
    });
  });

  it("loads a ready lesson in release mode", async () => {
    const { loadLesson } = await loader();
    const result = (await loadLesson({
      contentDir,
      mode: "release",
      book: "p3-b1",
      lesson: "ready",
    })) as unknown as LoadedEnvelope;
    expect(result.lesson.steps).toHaveLength(12);
  });

  it("treats an unknown mode value as release", async () => {
    for (const mode of ["staging", "", "DEMO", "demo "]) {
      const error = await loadError({
        contentDir,
        mode: mode as never,
        book: "p3-b1",
        lesson: "s01",
      });
      expect(error.code).toBe("not_ready");
    }
  });

  it("uses the schema argument instead of the Science envelope", async () => {
    const { loadLesson } = await loader();
    const customSchema = z.object({ marker: z.literal("FIXTURE-custom-schema") });
    const result = await loadLesson({
      contentDir,
      mode: "demo",
      book: "p3-b1",
      lesson: "custom",
      schema: customSchema,
    });
    expect(result).toEqual({ marker: "FIXTURE-custom-schema" });
  });

  it("never includes lesson text or an absolute path in an error message", async () => {
    const errors = [
      await loadError({
        contentDir,
        mode: "demo",
        book: "p3-b1",
        lesson: "absent",
      }),
      await loadError({
        contentDir,
        mode: "demo",
        book: "p3-b1",
        lesson: "broken",
      }),
      await loadError({
        contentDir,
        mode: "demo",
        book: "p3-b1",
        lesson: "old",
      }),
      await loadError({
        contentDir,
        mode: "release",
        book: "p3-b1",
        lesson: "s01",
      }),
      await loadError({
        contentDir,
        mode: "demo",
        book: "p3-b1",
        lesson: "../secret",
      }),
    ];
    const lessonTexts = [
      readyLessonFixture.lesson.lesson_title.en,
      readyLessonFixture.lesson.steps[0].title.en,
      readyLessonFixture.lesson.steps[0].objectives[0] ?? "FIXTURE-objective",
      INVALID_JSON_FIXTURE,
    ];
    for (const error of errors) {
      expect(error.code).toBeTypeOf("string");
      expect(error.message).not.toContain(contentDir);
      expect(error.message).not.toContain(workspaceRoot);
      expect(error.message).not.toMatch(/FIXTURE-/);
      for (const text of lessonTexts) {
        expect(error.message).not.toContain(text);
      }
    }
  });

  it("the loader source reads no process.env", async () => {
    const loaderPath = resolve(
      dirname(fileURLToPath(import.meta.url)),
      "../loader.ts",
    );
    let source: string;
    try {
      source = await readFile(loaderPath, "utf8");
    } catch {
      throw new Error("src/loader.ts is absent (the Red state has no loader)");
    }
    const occurrences = source.match(/process\.env/g) ?? [];
    console.log(`loader process.env occurrences: ${occurrences.length}`);
    expect(occurrences).toHaveLength(0);
  });
});
