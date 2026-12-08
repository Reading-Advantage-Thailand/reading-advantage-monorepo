// Local-only guard for the Storytime tests that read dev-machine files.
//
// Some cases read the hand-off packages under ~/Desktop/handoff, the content
// under ~/Desktop/Workbooks, or a gitignored document in a run folder. A CI
// runner holds none of those paths. The guarded cases skip there and run on
// a dev machine that holds the paths, so no gate is lost. Each guarded case
// names the path it needs through one of the two functions below.
import { existsSync } from "node:fs";

/**
 * Tells whether every path exists on this machine.
 * @param paths The dev-machine paths that a case reads.
 * @returns True when each path exists.
 */
export function devPathsReadable(...paths: string[]): boolean {
  return paths.length > 0 && paths.every((path) => existsSync(path));
}

/**
 * Tells whether at least one path exists on this machine.
 * @param paths The dev-machine paths of which a case reads one.
 * @returns True when at least one path exists.
 */
export function devAnyPathReadable(...paths: string[]): boolean {
  return paths.length > 0 && paths.some((path) => existsSync(path));
}
