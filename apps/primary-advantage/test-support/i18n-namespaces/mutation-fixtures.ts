/**
 * Mutation hooks of the i18n namespace guards (track reading_mem_i18n_namespaces_20260918, Task 1.3).
 *
 * Only tests import this helper. It is the only place that reads `I18N_MUTATION`.
 * `$T/mutations.mjs` sets the variable to one hook name per run. Each function changes a fresh
 * in-memory copy of its input when its hook is active, and returns the input itself otherwise.
 * An unknown name throws. The helper imports no production module.
 */

/** The hook names of the Primary mutation rows. */
export const PRIMARY_HOOKS = [
  "gap", "conflict", "entry", "pathname", "audience", "dynamic", "full", "map", "partition", "server",
  "unknown", "unscoped", "chain", "control", "fallback", "merge", "probe", "raw",
] as const;

export type PrimaryHook = (typeof PRIMARY_HOOKS)[number];

/** A client context of one fixture route: the merged messages, the locale and the time zone. */
export interface ContextCopy {
  messages: Record<string, unknown>;
  locale: string;
  timeZone: string;
}

/** A scan row of the shape that `normalizeSites` returns. */
export interface FixtureRow {
  cls: string;
  method: string;
  paths: string[];
  prefixes: string[];
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Reads the active hook name.
 * @param env The environment to read. The default is the process environment.
 * @returns The active hook, or undefined when the variable is unset or empty.
 * @throws When the variable names a hook that this app does not define.
 */
export function activeMutation(env: Record<string, string | undefined> = process.env): PrimaryHook | undefined {
  const name = env.I18N_MUTATION;
  if (name === undefined || name === "") return undefined;
  if (!(PRIMARY_HOOKS as readonly string[]).includes(name)) throw new Error(`unknown I18N_MUTATION "${name}"`);
  return name as PrimaryHook;
}

const removeUnder = (paths: readonly string[], prefix: string): string[] => paths.filter((p) => p !== prefix && !p.startsWith(`${prefix}.`));

/**
 * Applies a path-list hook to a copy of a `readonly string[]`.
 * @param hook The hook that the caller serves.
 * @param paths The expected or mapped paths.
 * @param arg The group that the hook adds. It is required for hooks that add a group.
 * @param env The environment to read.
 * @returns The input when the hook is inactive, else a changed copy.
 */
export function mutatePaths(hook: PrimaryHook, paths: readonly string[], arg?: string, env?: Record<string, string | undefined>): readonly string[] {
  if (activeMutation(env) !== hook) return paths;
  switch (hook) {
    case "entry": // an unused group in `teacher`
    case "server": // server metadata counted as a client group
      return [...paths, arg ?? "PublicSite"];
    case "map": // add `Admin` to the student entry
      return [...paths, "Admin"];
    case "audience": // remove `TeacherStudents`
      return removeUnder(paths, "TeacherStudents");
    case "dynamic": // remove the cloze alternative
      return removeUnder(paths, "LessonCloze");
    case "unscoped": // ignore the root translator in the game host
    case "raw": // omit `RpgRewards`
      return removeUnder(paths, "RpgRewards");
    default:
      throw new Error(`hook "${hook}" does not change a path list`);
  }
}

/**
 * Applies a message-tree hook to a deep copy of a plain message tree.
 * @param hook The hook that the caller serves.
 * @param tree The tree that a test compares.
 * @param other A second tree: the other locale for `partition`, the English source for `fallback`.
 * @param env The environment to read.
 * @returns The input when the hook is inactive, else a changed copy.
 */
export function mutateTree<T extends Record<string, unknown>>(hook: PrimaryHook, tree: T, other?: Record<string, unknown>, env?: Record<string, string | undefined>): T {
  if (activeMutation(env) !== hook) return tree;
  const copy = clone(tree) as Record<string, unknown>;
  switch (hook) {
    case "partition": // replace a selected value before reconstruction
      for (const key of Object.keys(copy)) {
        const value = copy[key];
        if (typeof value === "object" && value !== null) copy[key] = { ...(value as Record<string, unknown>), __fixtureSwapped: true };
      }
      return copy as T;
    case "control": // remove a full-control group
      delete copy[Object.keys(copy)[0] as string];
      return copy as T;
    case "merge": // discard inherited Error from the real split context copy
      delete copy.Error;
      return copy as T;
    case "fallback": // skip the Vietnamese overlay: the public groups stay absent
      for (const key of Object.keys(other ?? {})) delete copy[key];
      return copy as T;
    case "raw": // omit `RpgRewards`
      delete copy.RpgRewards;
      return copy as T;
    default:
      throw new Error(`hook "${hook}" does not change a message tree`);
  }
}

/**
 * Applies the `gap` hook to a copy of the recorded gap record (`locale` to absent paths).
 * @param gaps The gap record of the app fixture.
 * @param falseGap An effective path that a gap probe reads. The hook records it as a gap.
 * @param env The environment to read.
 * @returns The input when `gap` is inactive, else a copy with a false `vi` gap.
 */
export function mutateGaps(gaps: Readonly<Record<string, readonly string[]>>, falseGap = "SentencesPage.orderWordGame.startScreen.title", env?: Record<string, string | undefined>): Readonly<Record<string, readonly string[]>> {
  if (activeMutation(env) !== "gap") return gaps;
  const copy = clone(gaps) as Record<string, string[]>;
  copy.vi = [...(copy.vi ?? []), falseGap];
  return copy;
}

/**
 * Makes the named conflict fixture non-conflicting so the production throw assertion detects it.
 * @param parent The inherited messages.
 * @param addition The child messages that normally contain a conflicting leaf.
 * @param env The environment to read.
 * @returns The child messages, or a copy whose inherited leaf matches the parent during mutation.
 */
export function mutateConflictAddition(
  parent: Record<string, unknown>,
  addition: Record<string, unknown>,
  env?: Record<string, string | undefined>,
): Record<string, unknown> {
  if (activeMutation(env) !== "conflict") return addition;
  const copy = clone(addition);
  const parentPublic = parent.PublicSite as Record<string, unknown>;
  const childPublic = copy.PublicSite as Record<string, unknown>;
  childPublic.title = parentPublic.title;
  return copy;
}

/**
 * Returns a merge adapter for the provider chain of a test. The adapter deep-merges, and it rejects a
 * different value at an inherited leaf. The `conflict` hook makes it overwrite silently. The `merge` hook
 * discards the inherited `Error` group.
 * @param env The environment to read.
 * @returns The adapter. It does not change its inputs.
 * @throws From the adapter, when a child leaf differs from a parent leaf and `conflict` is inactive.
 */
export function mergeAdapter(env?: Record<string, string | undefined>): (parent: Record<string, unknown>, addition: Record<string, unknown>) => Record<string, unknown> {
  const mode = activeMutation(env);
  const merge = (parent: Record<string, unknown>, addition: Record<string, unknown>, at: string): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...parent };
    for (const [key, value] of Object.entries(addition)) {
      const here = at ? `${at}.${key}` : key;
      const inherited = out[key];
      const bothObjects = typeof inherited === "object" && inherited !== null && typeof value === "object" && value !== null;
      if (bothObjects) out[key] = merge(inherited as Record<string, unknown>, value as Record<string, unknown>, here);
      else if (inherited !== undefined && inherited !== value && mode !== "conflict") throw new Error(`conflicting leaf at ${here}`);
      else out[key] = value;
    }
    return out;
  };
  return (parent, addition) => {
    if (mode !== "merge") return merge(parent, addition, "");
    const { Error: _discarded, ...rest } = merge(parent, addition, "");
    return rest;
  };
}

/**
 * Applies the `chain` hook to two separate context copies. The first copy gets an extra leaf. The second
 * copy gets another time zone. Each fault must fail the same assertion on its own.
 * @param context The deepest client context of a route.
 * @param env The environment to read.
 * @returns The input and the input again when the hook is inactive, else the two faulty copies.
 */
export function chainFaults(context: ContextCopy, env?: Record<string, string | undefined>): [ContextCopy, ContextCopy] {
  if (activeMutation(env) !== "chain") return [context, context];
  const extra = clone(context);
  extra.messages.__fixtureExtra = { leaf: "extra" };
  const zone = clone(context);
  zone.timeZone = "UTC";
  return [extra, zone];
}

/**
 * Models the omitted root prop: the `full` hook removes `messages` from a copied props object.
 * @param props The props of the root provider element.
 * @param env The environment to read.
 * @returns The input when `full` is inactive, else a copy without `messages`.
 */
export function mutateProps<P extends object>(props: P, env?: Record<string, string | undefined>): P {
  if (activeMutation(env) !== "full") return props;
  const { messages: _omitted, ...rest } = clone(props) as P & { messages?: unknown };
  return rest as P;
}

/**
 * Applies a source hook to a copy of a source text.
 * @param source The text of a fixture copy.
 * @param env The environment to read.
 * @returns The input when `pathname` is inactive, else the text with a `usePathname` edge.
 */
export function mutateSource(source: string, env?: Record<string, string | undefined>): string {
  if (activeMutation(env) !== "pathname") return source;
  return `import { usePathname } from "next/navigation";\n${source}\nexport const fixturePathname = () => usePathname();\n`;
}

/**
 * Applies the `unknown` hook to a copy of the normalized rows of a fixture.
 * @param rows The rows of a synthetic fixture.
 * @param env The environment to read.
 * @returns The input when `unknown` is inactive, else the rows without unresolved rows.
 */
export function mutateRows<R extends FixtureRow>(rows: readonly R[], env?: Record<string, string | undefined>): readonly R[] {
  return activeMutation(env) === "unknown" ? clone(rows as R[]).filter((r) => r.cls !== "unresolved") : rows;
}

/**
 * Applies the `probe` hook to a diagnostic message.
 * @param message The route-aware diagnostic of the harness.
 * @param branch The missing configuration branch that the diagnostic names.
 * @param env The environment to read.
 * @returns The input when `probe` is inactive, else the message without the branch.
 */
export function mutateDiagnostic(message: string, branch: string, env?: Record<string, string | undefined>): string {
  return activeMutation(env) === "probe" ? message.split(branch).join("") : message;
}
