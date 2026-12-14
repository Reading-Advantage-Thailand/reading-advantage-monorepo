import { describe, expect, it, vi } from "vitest";

const getMessages = vi.hoisted(() => vi.fn());
vi.mock("next-intl/server", () => ({ getMessages }));

import { layoutNamespaces, namespacesFor, selectMessages } from "@/i18n/namespaces";
import { LocaleProvider } from "../locale-provider";
import { NamespaceMessages } from "../namespace-messages";

describe("LocaleProvider", () => {
  it("supplies only the selected additions of a nested layout", async () => {
    const messages = { AuthPage: { title: "Sign in" }, Admin: { title: "Admin" }, PublicSite: { tagline: "Tagline" } };
    getMessages.mockResolvedValue(messages);
    const provider = await LocaleProvider({ layout: "auth", children: "Form" });
    expect(provider.type).toBe(NamespaceMessages);
    expect(provider.props.messages).toEqual(selectMessages(messages, layoutNamespaces.auth));
    expect(provider.props.messages).toEqual({ AuthPage: { title: "Sign in" } });
    expect(provider.props.children).toBe("Form");
  });

  it("rejects an unknown layout id with a clear error", async () => {
    getMessages.mockResolvedValue({});
    await expect(LocaleProvider({ layout: "nope" as never, children: "Game" })).rejects.toThrow(
      /^unknown layout id: nope; valid ids: root, .*teacher$/,
    );
  });

  it("rejects an inherited object key as a layout id", () => {
    expect(() => namespacesFor("toString")).toThrow(/^unknown layout id: toString; valid ids: /);
    expect(namespacesFor("teacher")).toBe(layoutNamespaces.teacher);
  });
});
