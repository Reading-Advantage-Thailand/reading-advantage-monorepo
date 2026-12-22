import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { usePathname } from "@/locales/navigation";
import { useCurrentLocale } from "@/locales/client";
import { LocaleSwitcher } from "@/switcher/locale-switcher";

vi.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: vi.fn(() => "en"),
  useChangeLocale: vi.fn(() => vi.fn()),
}));

beforeAll(() => {
  Element.prototype.hasPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.mocked(usePathname).mockReturnValue("/");
  vi.mocked(useCurrentLocale).mockReturnValue("en");
});

/**
 * Renders the switcher and returns the labels of its open options.
 * @param pathname The path of the page, without a locale prefix.
 * @param currentLocale The locale of the page.
 * @returns The option labels, in order.
 */
async function openOptionLabels(
  pathname: string,
  currentLocale = "en",
): Promise<(string | null)[]> {
  vi.mocked(usePathname).mockReturnValue(pathname);
  vi.mocked(useCurrentLocale).mockReturnValue(currentLocale);
  const user = userEvent.setup();
  render(<LocaleSwitcher />);
  await user.click(screen.getByRole("combobox"));
  return screen.queryAllByRole("option").map((option) => option.textContent);
}

describe("LocaleSwitcher", () => {
  it("offers every language on a page that has every language", async () => {
    expect(await openOptionLabels("/")).toEqual(["en", "th", "zh"]);
  });

  it("offers only English and Thai on the privacy page", async () => {
    expect(await openOptionLabels("/privacy")).toEqual(["en", "th"]);
  });

  it("offers only English and Thai on the privacy page in Chinese", async () => {
    expect(await openOptionLabels("/privacy", "zh")).toEqual(["en", "th"]);
  });

  it("offers only English and Thai on the Thai privacy page", async () => {
    expect(await openOptionLabels("/privacy", "th")).toEqual(["th", "en"]);
  });
});
