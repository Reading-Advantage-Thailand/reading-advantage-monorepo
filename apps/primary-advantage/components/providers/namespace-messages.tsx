"use client";

import { ReactNode, useMemo } from "react";
import { AbstractIntlMessages, NextIntlClientProvider, useLocale, useMessages, useTimeZone } from "next-intl";

const isObject = (value: unknown): value is AbstractIntlMessages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Merges the messages that a nested layout adds into the inherited messages by path.
 * @param parent The messages of the parent provider.
 * @param addition The messages that the nested layout adds.
 * @param at The dotted path of the current level. Callers leave it empty.
 * @returns A new tree. Parent siblings stay. The inputs do not change.
 * @throws When the addition holds a different value at a leaf that the parent already holds.
 */
export function mergeMessages(
  parent: AbstractIntlMessages,
  addition: AbstractIntlMessages,
  at = "",
): AbstractIntlMessages {
  const out: AbstractIntlMessages = { ...parent };
  for (const [key, value] of Object.entries(addition)) {
    const here = at ? `${at}.${key}` : key;
    const inherited = out[key];
    if (isObject(inherited) && isObject(value)) out[key] = mergeMessages(inherited, value, here);
    else if (inherited !== undefined && inherited !== value) throw new Error(`conflicting message leaf at ${here}`);
    else out[key] = value;
  }
  return out;
}

/**
 * Supplies a nested layout's additional messages on top of the inherited messages.
 * @param props The messages that this layout adds and the content to render.
 * @returns The content inside a provider that holds the inherited and the added messages.
 */
export function NamespaceMessages({ messages, children }: { messages: AbstractIntlMessages; children: ReactNode }) {
  const parent = useMessages();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const merged = useMemo(() => mergeMessages(parent, messages), [parent, messages]);
  return (
    <NextIntlClientProvider locale={locale} messages={merged} timeZone={timeZone}>
      {children}
    </NextIntlClientProvider>
  );
}
