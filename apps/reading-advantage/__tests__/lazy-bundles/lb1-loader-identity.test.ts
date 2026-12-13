/**
 * LB-1, loader identity. Each of the 14 loaders of `PHASE_LOADERS` must resolve to the stub of its own
 * phase file. `lazy-phases.tsx` does not exist yet, so the module is read inside each test body.
 * A missing module fails each test with the "Cannot find module" error of Jest.
 */

/** The 14 phase files in phase order. The names come from `components/lesson/phases/` and `spec.md` FR-1. */
const mockPhaseFiles = [
  "phase1-introduction",
  "phase2-vocabulary-preview",
  "phase3-first-reading",
  "phase4-vocabulary-collection",
  "phase5-deep-reading",
  "phase6-sentence-collection",
  "phase7-multiple-choice",
  "phase8-short-answer",
  "phase9-vocabulary-flashcards",
  "phase10-vocabulary-matching",
  "phase11-sentence-flashcards",
  "phase12-sentence-activities",
  "phase13-language-questions",
  "phase14-lesson-summary",
];

/** Phase files whose stub factory ran, in the order of the first require. */
const mockLoaded: string[] = [];
/** The stub factory of this file throws, so its loader rejects. */
let mockFailFile: string | null = null;

// Not hoisted: the loop runs at the start of the file, before any test body reads a module.
for (const mockFile of mockPhaseFiles) {
  jest.mock(`@/components/lesson/phases/${mockFile}`, () => {
    if (mockFailFile === mockFile) throw new Error(`chunk failed: ${mockFile}`);
    mockLoaded.push(mockFile);
    return { __esModule: true, default: Object.assign(() => null, { stubFor: mockFile }) };
  });
}

type Loader = () => Promise<{ default: { stubFor: string } }>;
interface LazyPhasesModule {
  PHASE_LOADERS: Record<number, Loader>;
  prefetchPhase: (n: number) => Promise<unknown>;
  tryPrefetchPhase: (n: number) => Promise<boolean>;
}

/** Reads the new module by a variable path, so `tsc` passes while the file is missing. */
async function loadLazyPhases(): Promise<LazyPhasesModule> {
  const path = "@/components/lesson/phases/lazy-phases";
  return (await import(path)) as LazyPhasesModule;
}

const PHASE_NUMBERS = Array.from({ length: 14 }, (_, i) => i + 1);

describe("lazy-phases loader identity", () => {
  beforeEach(() => {
    jest.resetModules();
    mockLoaded.length = 0;
    mockFailFile = null;
  });

  it("PHASE_LOADERS has the keys 1 to 14 and 14 functions", async () => {
    const { PHASE_LOADERS } = await loadLazyPhases();
    expect(Object.keys(PHASE_LOADERS).sort((a, b) => Number(a) - Number(b))).toEqual(PHASE_NUMBERS.map(String));
    for (const n of PHASE_NUMBERS) expect(typeof PHASE_LOADERS[n]).toBe("function");
  });

  it("importing lazy-phases loads no phase module", async () => {
    await loadLazyPhases();
    expect(mockLoaded).toEqual([]);
  });

  it.each(PHASE_NUMBERS)("PHASE_LOADERS[%i] resolves to the stub of its own phase file", async (n) => {
    const { PHASE_LOADERS } = await loadLazyPhases();
    expect(typeof PHASE_LOADERS[n]).toBe("function");
    const loaded = await PHASE_LOADERS[n]();
    expect(loaded.default.stubFor).toBe(mockPhaseFiles[n - 1]);
    expect(mockLoaded).toEqual([mockPhaseFiles[n - 1]]);
  });

  it("prefetchPhase(7) loads the module of phase 7 and no other", async () => {
    const { prefetchPhase } = await loadLazyPhases();
    await prefetchPhase(7);
    expect(mockLoaded).toEqual(["phase7-multiple-choice"]);
  });

  it.each([0, 15])("prefetchPhase(%i) resolves and loads nothing", async (n) => {
    const { prefetchPhase } = await loadLazyPhases();
    await expect(prefetchPhase(n)).resolves.toBeUndefined();
    expect(mockLoaded).toEqual([]);
  });

  it("prefetchPhase(7) rejects when the loader of phase 7 rejects", async () => {
    const { prefetchPhase } = await loadLazyPhases();
    mockFailFile = "phase7-multiple-choice";
    await expect(prefetchPhase(7)).rejects.toThrow("chunk failed: phase7-multiple-choice");
  });

  it("tryPrefetchPhase(7) resolves true and loads phase 7 only", async () => {
    const { tryPrefetchPhase } = await loadLazyPhases();
    await expect(tryPrefetchPhase(7)).resolves.toBe(true);
    expect(mockLoaded).toEqual(["phase7-multiple-choice"]);
  });

  it.each([0, 15])("tryPrefetchPhase(%i) resolves true and loads nothing", async (n) => {
    const { tryPrefetchPhase } = await loadLazyPhases();
    await expect(tryPrefetchPhase(n)).resolves.toBe(true);
    expect(mockLoaded).toEqual([]);
  });

  it("tryPrefetchPhase(7) resolves false and logs with console.error when the loader rejects", async () => {
    const { tryPrefetchPhase } = await loadLazyPhases();
    mockFailFile = "phase7-multiple-choice";
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      await expect(tryPrefetchPhase(7)).resolves.toBe(false);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0].map(String).join(" ")).toContain("chunk failed: phase7-multiple-choice");
    } finally {
      spy.mockRestore();
    }
  });
});
