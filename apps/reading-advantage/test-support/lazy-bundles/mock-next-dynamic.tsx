/**
 * Recording mock of `next/dynamic` for `lb2-dynamic-options.test.tsx` only. The render tests use the real
 * `next/dynamic`. Use it with `jest.mock("next/dynamic", () => require("@/test-support/lazy-bundles/mock-next-dynamic"))`.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";

/** The options object that a source file passes to `dynamic()`. */
export interface RecordedOptions {
  ssr?: boolean;
  loading?: (...args: unknown[]) => ReactNode;
  [key: string]: unknown;
}

type Props = Record<string, unknown>;
type Loader = () => Promise<unknown>;

interface DynamicCall {
  loader: Loader;
  options: RecordedOptions;
  resolved: ComponentType<Props> | null;
  subscribers: Set<(n: number) => void>;
}

const records: DynamicCall[] = [];

/**
 * Lists the options object of each `dynamic()` call since the last reset.
 * @returns The options objects in call order.
 */
export function recordedOptions(): RecordedOptions[] {
  return records.map((r) => r.options);
}

/**
 * Forgets every recorded call. Call it in `beforeEach`. Do not call `jest.resetModules()` with it: a second copy of React breaks the hooks.
 */
export function resetDynamic(): void {
  records.length = 0;
}

/**
 * Calls every recorded loader and renders its result in place of the loading content.
 * It accepts a component or a module with `default`: the phase loaders return modules and the game loaders return components.
 * Wrap the call in `act` when a rendered tree is on screen.
 * @returns A promise that settles after every loader settled and every mounted component updated.
 */
export async function resolveAll(): Promise<void> {
  await Promise.all(
    records.map(async (r) => {
      const loaded = (await r.loader()) as { default?: ComponentType<Props> } | ComponentType<Props>;
      r.resolved = (typeof loaded === "object" && loaded !== null && "default" in loaded
        ? loaded.default
        : loaded) as ComponentType<Props>;
      r.subscribers.forEach((notify) => notify(1));
    }),
  );
}

/**
 * Stands in for `next/dynamic`. The returned component renders `options.loading()` until `resolveAll()` ran.
 * @param loader Function that returns the import promise.
 * @param options Options object. The mock stores it as it is.
 * @returns A component.
 */
export default function dynamic(loader: Loader, options: RecordedOptions = {}): ComponentType<Props> {
  const record: DynamicCall = { loader, options, resolved: null, subscribers: new Set() };
  records.push(record);
  return function MockDynamic(props: Props) {
    const [, update] = useState(0);
    useEffect(() => {
      record.subscribers.add(update);
      return () => void record.subscribers.delete(update);
    }, []);
    const Resolved = record.resolved;
    if (Resolved) return <Resolved {...props} />;
    return <>{options.loading ? options.loading() : null}</>;
  };
}
