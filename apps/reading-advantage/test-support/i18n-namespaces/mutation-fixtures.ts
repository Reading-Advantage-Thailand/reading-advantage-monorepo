/**
 * Mutation hooks of the i18n namespace guards (track reading_mem_i18n_namespaces_20260918, Task 1.3).
 *
 * Only tests import this helper. It is the only place that reads `I18N_MUTATION`.
 * `$T/mutations.mjs` sets the variable to one hook name per run. Each function changes a fresh
 * in-memory copy of its input when its hook is active, and returns the input itself otherwise.
 * An unknown name throws. The helper imports no production module.
 */

/** The hook names of the Reading mutation rows. */
export const READING_HOOKS = [
  "gap", "conflict", "entry", "pathname", "dynamic", "full", "map", "methods", "partition", "root",
  "server", "staff", "unknown", "unscoped", "variable", "chain", "control", "merge", "probe",
] as const;

export type ReadingHook = (typeof READING_HOOKS)[number];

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
  [key: string]: unknown;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Reads the active hook name.
 * @param env The environment to read. The default is the process environment.
 * @returns The active hook, or undefined when the variable is unset or empty.
 * @throws When the variable names a hook that this app does not define.
 */
export function activeMutation(env: Record<string, string | undefined> = process.env): ReadingHook | undefined {
  const name = env.I18N_MUTATION;
  if (name === undefined || name === "") return undefined;
  if (!(READING_HOOKS as readonly string[]).includes(name)) throw new Error(`unknown I18N_MUTATION "${name}"`);
  return name as ReadingHook;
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
export function mutatePaths(hook: ReadingHook, paths: readonly string[], arg?: string, env?: Record<string, string | undefined>): readonly string[] {
  if (activeMutation(env) !== hook) return paths;
  switch (hook) {
    case "entry": // an unused group in `(teacher)/teacher`
    case "root": // a child-only group in the root
    case "server": // a server-only group counted as a client group
      return [...paths, arg ?? "pages.__unusedFixture"];
    case "map": // remove `pages.student`
      return removeUnder(paths, "pages.student");
    case "staff": // remove `pages.teacher.AssignmentPage`
      return removeUnder(paths, "pages.teacher.AssignmentPage");
    case "dynamic": // drop the chapter-rating scope from the actual rating consumer
      return removeUnder(paths, "components.rateChapter");
    case "unscoped": // drop the sign-in prefix
      return removeUnder(paths, "pages.signInForm");
    case "variable": // omit the scanned class-detail namespace from its mapped teacher entry
      return removeUnder(paths, "pages.teacher");
    default:
      throw new Error(`hook "${hook}" does not change a path list`);
  }
}

/**
 * Applies a message-tree hook to a deep copy of a plain message tree.
 * @param hook The hook that the caller serves.
 * @param tree The tree that a test compares.
 * @param other A second tree for `partition` (the other locale) and `gap` (the English fill).
 * @param env The environment to read.
 * @returns The input when the hook is inactive, else a changed copy.
 */
export function mutateTree<T extends Record<string, unknown>>(hook: ReadingHook, tree: T, other?: Record<string, unknown>, env?: Record<string, string | undefined>): T {
  if (activeMutation(env) !== hook) return tree;
  const copy = clone(tree) as Record<string, unknown>;
  switch (hook) {
    case "full": // all groups instead of the selection
      return clone((other ?? tree) as T);
    case "partition": // swap the values of two locales
      return clone((other ?? tree) as T);
    case "control": // remove a full-control group
      delete copy[Object.keys(copy)[0] as string];
      return copy as T;
    case "gap": // fill the exact missing path that the parity probe reads
      if (other !== undefined) {
        const merge = (target: Record<string, unknown>, source: Record<string, unknown>): void => {
          for (const [key, value] of Object.entries(source)) {
            const current = target[key];
            if (current && value && typeof current === "object" && typeof value === "object") {
              merge(current as Record<string, unknown>, value as Record<string, unknown>);
            } else target[key] = clone(value);
          }
        };
        merge(copy, other);
      }
      return copy as T;
    default:
      throw new Error(`hook "${hook}" does not change a message tree`);
  }
}

/** Shallow-merges the first level of a child addition into a parent, for the `merge` hook. */
const shallowMerge = (parent: Record<string, unknown>, addition: Record<string, unknown>): Record<string, unknown> => ({ ...parent, ...addition });

/**
 * Returns a merge adapter for the provider chain of a test. The adapter deep-merges, and it rejects a
 * different value at an inherited leaf. The `conflict` hook makes it overwrite silently. The `merge` hook
 * replaces inherited siblings under a shared parent.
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
  return (parent, addition) => (mode === "merge" ? shallowMerge(parent, addition) : merge(parent, addition, ""));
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
 * Applies a scan-row hook to a copy of the normalized rows.
 * @param rows The rows of a synthetic fixture.
 * @param env The environment to read.
 * @returns The input when the hooks are inactive. `methods` removes raw and rich rows. `unknown` removes unresolved rows.
 */
export function mutateRows<R extends FixtureRow>(rows: readonly R[], env?: Record<string, string | undefined>): readonly R[] {
  const hook = activeMutation(env);
  if (hook === "methods") return clone(rows as R[]).filter((r) => r.method !== "raw" && r.method !== "rich");
  if (hook === "unknown") return clone(rows as R[]).filter((r) => r.cls !== "unresolved");
  return rows;
}

/**
 * Applies the `probe` hook to a diagnostic message.
 * @param message The route-aware diagnostic of the harness.
 * @param prefix The missing prefix that the diagnostic names.
 * @param env The environment to read.
 * @returns The input when `probe` is inactive, else the message without the prefix.
 */
export function mutateDiagnostic(message: string, prefix: string, env?: Record<string, string | undefined>): string {
  return activeMutation(env) === "probe" ? message.split(prefix).join("") : message;
}
