import type { NextRequest } from "next/server";
import type { NextResponse } from "next/server";

export type ProxyHandler = (
  req: NextRequest,
) => Promise<NextResponse> | NextResponse;

export interface ProxyEntry {
  loadedPath: string;
  handler: ProxyHandler;
}

function isModuleNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "MODULE_NOT_FOUND"
  );
}

function loadCandidate(path: string): ProxyEntry {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require(path) as { default?: ProxyHandler };
  if (typeof mod.default !== "function") {
    throw new Error(`proxy-entry: ${path} has no default export`);
  }
   
  const resolved = require.resolve(path) as string;  return { loadedPath: resolved, handler: mod.default };
}

/**
 * Loads the proxy entry point. It prefers `../../proxy` (the P4.2 target)
 * and falls back to `../../middleware` (the base file). A failure other
 * than a missing module is rethrown, so a broken proxy cannot hide behind
 * the fallback.
 * @returns The loaded handler and its resolved path.
 * @throws When neither module loads.
 */
export function loadProxyEntry(): ProxyEntry {
  try {
    return loadCandidate("../../proxy");
  } catch (error) {
    if (!isModuleNotFound(error)) {
      throw error;
    }
    return loadCandidate("../../middleware");
  }
}
