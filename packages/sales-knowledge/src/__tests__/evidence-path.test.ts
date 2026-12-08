import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import { resolvePackagedEvidencePath } from "../evidence.js";

const PACKAGE_ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const EVIDENCE_FILE = join(
  PACKAGE_ROOT,
  "dist/data/evidence/release-candidate.json",
);

describe("resolvePackagedEvidencePath", () => {
  it("resolves a Vite /@fs/ pathname to the absolute file path", () => {
    const evidenceUrl = new URL(`/@fs${EVIDENCE_FILE}`, "http://localhost");
    expect(evidenceUrl.pathname.startsWith("/@fs/")).toBe(true);
    expect(resolvePackagedEvidencePath(evidenceUrl)).toBe(EVIDENCE_FILE);
  });

  it("resolves a file URL to the absolute file path", () => {
    expect(resolvePackagedEvidencePath(pathToFileURL(EVIDENCE_FILE))).toBe(
      EVIDENCE_FILE,
    );
  });

  it("resolves a /_next/ pathname inside the package folder", () => {
    const evidenceUrl = new URL(
      "/_next/data/evidence/release-candidate.json",
      "http://localhost",
    );
    const resolved = resolvePackagedEvidencePath(evidenceUrl);
    expect(resolved.endsWith(join("data", "evidence", "release-candidate.json"))).toBe(
      true,
    );
    expect(resolved).not.toContain("_next");
  });

  it("resolves a /static/media/ pathname to the Next.js assets folder", () => {
    const evidenceUrl = new URL(
      "/static/media/release-candidate.json",
      "http://localhost",
    );
    const assetsFolder =
      process.env.NODE_ENV === "development"
        ? ".next/dev/server/assets"
        : ".next/server/assets";
    expect(resolvePackagedEvidencePath(evidenceUrl)).toBe(
      resolve(process.cwd(), assetsFolder, "release-candidate.json"),
    );
  });
});
