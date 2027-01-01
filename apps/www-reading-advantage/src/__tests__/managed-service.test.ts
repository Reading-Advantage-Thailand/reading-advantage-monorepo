import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page, {
  generateMetadata,
} from "@/app/[locale]/(marketing)/services/managed-service/page";
import { getScopedI18n } from "@/locales/server";
import * as messages from "@/locales/pages/managed-service";

async function render(locale: keyof typeof messages) {
  vi.mocked(getScopedI18n).mockResolvedValue(
    vi.fn((key: string) => {
      let value: unknown = messages[locale];
      for (const part of key.split("."))
        value = (value as Record<string, unknown>)[part];
      return String(value);
    }) as unknown as Awaited<ReturnType<typeof getScopedI18n>>,
  );
  const props = { params: Promise.resolve({ locale }) };
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(await Page(props));
  return {
    description: (await generateMetadata(props)).description,
    text: root.textContent,
    images: Array.from(root.querySelectorAll("img"), (img) => [
      img.getAttribute("src"),
      img.alt,
    ]),
  };
}

it("keeps Chinese text, metadata and images unchanged", async () => {
  expect(await render("zh")).toMatchSnapshot();
});

it.each(["en", "th"] as const)(
  "renders the approved %s offer",
  async (locale) => {
    const page = await render(locale);
    const copy = messages[locale];
    expect(page.description).not.toBe(copy.hero.description);
    expect(page.text).toContain(copy.features.description);
    expect(page.text).toContain(copy.cta.title);
    expect(page.text).toContain(
      locale === "en" ? "Picture Monday morning" : "ลองนึกภาพเช้าวันจันทร์",
    );
  },
);
