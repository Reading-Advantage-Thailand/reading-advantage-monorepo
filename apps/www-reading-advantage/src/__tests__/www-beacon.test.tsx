import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import RootLayout from "@/app/[locale]/layout";

vi.mock("next-intl/server", () => ({ getMessages: async () => ({}) }));

it.each(["en", "th", "zh"])("renders one deferred ra-www beacon for %s", async (locale) => {
  const layout = await RootLayout({ params: Promise.resolve({ locale }), children: "Page" });
  const page = new DOMParser().parseFromString(renderToStaticMarkup(layout), "text/html");
  const scripts = page.querySelectorAll('script[src="https://static.cloudflareinsights.com/beacon.min.js"]');
  expect(scripts).toHaveLength(1);
  expect(scripts[0].hasAttribute("defer")).toBe(true);
  expect(scripts[0].getAttribute("data-cf-beacon")).toBe('{"token":"9b24cdfe225a4afb8eb93a48ccfef735"}');
});
