/** The current phase of the first launch. */
export type IntroState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "playing" }
  | { kind: "poster" }
  | { kind: "finished" }
  | { kind: "skipped" }
  | { kind: "failed" };

type IntroEvent = "mounted" | "videoReady" | "ended" | "skip" | "error" | "stalled" | "reducedMotion" | "tick";

/**
 * Advances the intro until it reaches a terminal state.
 * @param state The current phase.
 * @param event The playback, timer or user event.
 * @returns The next phase.
 */
export function transition(state: IntroState, event: IntroEvent): IntroState {
  if (["finished", "skipped", "failed"].includes(state.kind)) return state;
  if (event === "skip") return { kind: "skipped" };
  if (state.kind === "poster") return event === "tick" ? { kind: "finished" } : state;
  if (event === "reducedMotion") return { kind: "poster" };
  if (event === "error") return { kind: "failed" };
  if (state.kind === "idle") return event === "mounted" ? { kind: "loading" } : state;
  if (event === "stalled") return { kind: "failed" };
  if (event === "ended") return { kind: "finished" };
  if (event === "videoReady") return { kind: "playing" };
  return state;
}

/**
 * Gets browser storage when the browser permits access.
 * @returns The storage object or null.
 */
export function introStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Checks the launch marker.
 * @param storage The available storage.
 * @param key The app marker.
 * @returns Whether the intro ran.
 */
export function hasSeenIntro(storage: Pick<Storage, "getItem"> | null, key: string) {
  try {
    return storage?.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * Saves the launch marker when storage permits writes.
 * @param storage The available storage.
 * @param key The app marker.
 * @returns Nothing.
 */
export function markIntroSeen(storage: Pick<Storage, "setItem"> | null, key: string) {
  try {
    storage?.setItem(key, "1");
  } catch {
    // The user can continue without a marker.
  }
}
