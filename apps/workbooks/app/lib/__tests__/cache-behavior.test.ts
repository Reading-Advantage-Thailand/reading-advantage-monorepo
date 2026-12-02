// @vitest-environment node
/**
 * Ordinary response caching of the workbooks editions API.
 *
 * `app/api/editions/route.ts` lists the tenant's published workbook editions
 * and answers every outcome with `Cache-Control: no-store, private`, so a
 * browser or proxy never caches one tenant's edition list for another. The
 * ordinary case covers the signed-in list answer (200); the boundary case
 * covers the signed-out answer (401) with no repository read. Both cases reuse
 * the mocked session and repository of the editions route tests.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../session", () => ({
  getWorkbookSession: vi.fn(),
}));

vi.mock("../../../lib/repository", () => ({
  getWorkbookRepository: () => repositorySpy,
}));

const repositorySpy = {
  listEditions: vi.fn(),
};

import { GET } from "../../api/editions/route";
import { getWorkbookSession } from "../session";

const SESSION = {
  actorId: "actor-1",
  tenantId: "tenant-1",
  role: "WORKBOOK_ADMIN",
  username: "editor",
};

function edition() {
  return {
    editionId: "edition-1",
    draftId: "draft-1",
    version: 1,
    contentHash: "hash-1",
    publishedAt: "2026-08-03T00:00:00.000Z",
    snapshot: { content: { title: "Published Lesson" } },
  };
}

describe("workbooks editions response caching", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("signed-in editions list answers 200 with a private no-store cache header (ordinary)", async () => {
    vi.mocked(getWorkbookSession).mockResolvedValue(SESSION);
    repositorySpy.listEditions.mockResolvedValue([edition()]);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store, private");
    expect(repositorySpy.listEditions).toHaveBeenCalledWith("tenant-1");
  });

  it("signed-out editions request answers 401 with a private no-store cache header (ordinary boundary)", async () => {
    vi.mocked(getWorkbookSession).mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store, private");
    expect(repositorySpy.listEditions).not.toHaveBeenCalled();
  });
});
