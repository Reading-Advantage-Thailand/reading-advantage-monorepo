import { ReactNode } from "react";
import { getMessages } from "next-intl/server";
import { LayoutId, namespacesFor, selectMessages } from "@/i18n/namespaces";
import { NamespaceMessages } from "./namespace-messages";

type LocaleProviderProps = {
  /** The nested layout that renders this provider. */
  layout: Exclude<LayoutId, "root">;
  children: ReactNode;
};

/**
 * Supplies the translations that one nested layout adds to the root messages.
 * The selection runs on the request messages after the public fallback.
 * @param props The layout id and the page content.
 * @returns The content inside a provider that holds the inherited and the added messages.
 * @throws When the layout id is not in the layout map.
 */
export async function LocaleProvider({ layout, children }: LocaleProviderProps) {
  const messages = selectMessages(await getMessages(), namespacesFor(layout));
  return <NamespaceMessages messages={messages}>{children}</NamespaceMessages>;
}
