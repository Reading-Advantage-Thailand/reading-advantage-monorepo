import { getMessages } from "next-intl/server";
import { layoutNamespaces, selectMessages } from "@/i18n/namespaces";
import { LocaleProvider } from "./locale-provider";
import { NamespaceMessages } from "./namespace-messages";

jest.mock("next-intl", () => ({ NextIntlClientProvider: () => null }));
jest.mock("next-intl/server", () => ({ getMessages: jest.fn() }));
jest.mock("./namespace-messages", () => ({ NamespaceMessages: () => null }));

it.each([
  ["en", "Play"],
  ["th", "เล่น"],
])("supplies requested %s messages to client controls", async (locale, play) => {
  const messages = { game: { play }, components: { menu: { play } }, pages: { admin: { play } } };
  jest.mocked(getMessages).mockResolvedValue(messages);
  const provider = await LocaleProvider({ locale, layout: "(index)", children: "Game" });
  expect(getMessages).toHaveBeenLastCalledWith({ locale });
  expect(provider.type).toBe(NamespaceMessages);
  expect(provider.props.messages).toEqual(selectMessages(messages, layoutNamespaces["(index)"]));
  expect(provider.props.messages).toEqual({ components: { menu: { play } } });
  expect(provider.props.children).toBe("Game");
});

it.each([
  ["en", "Play"],
  ["th", "เล่น"],
])("sends the root selection with the locale and time zone in %s", async (locale, play) => {
  jest.mocked(getMessages).mockResolvedValue({ game: { play }, components: { menu: { play } } });
  const provider = await LocaleProvider({ locale, children: "Game" });
  expect(getMessages).toHaveBeenLastCalledWith({ locale });
  expect(provider.props.messages).toEqual({});
  expect(provider.props.locale).toBe(locale);
  expect(provider.props.timeZone).toBe("Asia/Bangkok");
  expect(provider.props.children).toBe("Game");
});

it("rejects an unknown layout id with a clear error", async () => {
  jest.mocked(getMessages).mockResolvedValue({});
  await expect(LocaleProvider({ locale: "en", layout: "nope" as never, children: "Game" })).rejects.toThrow(
    /^unknown layout id: nope; valid ids: root, .*role-selection$/,
  );
});
