"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Shows the year of the visitor's clock. A saved page holds the build year until
 * the browser replaces it.
 * @param props The year at build time.
 * @returns The year.
 */
export default function CurrentYear({ built }: { built: number }) {
  return useSyncExternalStore(
    subscribe,
    () => new Date().getFullYear(),
    () => built,
  );
}
