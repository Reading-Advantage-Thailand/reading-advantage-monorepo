import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import ZhongwenAdvantage from "@/app/[locale]/(marketing)/products/zhongwen-advantage/page";

afterEach(() => {
  cleanup();
});

describe("ZhongwenAdvantage", () => {
  it("renders no level mapping (selling lines, D3)", async () => {
    const jsx = await ZhongwenAdvantage({ params: Promise.resolve({ locale: "en" }) });
    render(jsx);
    const mapping = document.querySelector("[data-testid='level-mapping']");
    expect(mapping).toBeNull();
  });

  it("renders combined FAQ/waitlist section", async () => {
    const jsx = await ZhongwenAdvantage({ params: Promise.resolve({ locale: "en" }) });
    render(jsx);
    const section = document.querySelector("[data-testid='combined-faq-waitlist']");
    expect(section).toBeInTheDocument();
  });

  it("renders large image break", async () => {
    const jsx = await ZhongwenAdvantage({ params: Promise.resolve({ locale: "en" }) });
    render(jsx);
    const imageBreak = document.querySelector("[data-testid='image-break']");
    expect(imageBreak).toBeInTheDocument();
  });

  it("renders editorial cards", async () => {
    const jsx = await ZhongwenAdvantage({ params: Promise.resolve({ locale: "en" }) });
    render(jsx);
    const cards = document.querySelectorAll("[data-testid='editorial-card']");
    expect(cards.length).toBeGreaterThanOrEqual(2);
  });
});

describe("ZhongwenAdvantage waitlist section", () => {
  it.each(["en", "th", "zh"])(
    "renders no form and no email input, and has the contact link, in %s",
    async (locale) => {
      const ui = await ZhongwenAdvantage({
        params: Promise.resolve({ locale }),
      } as never);
      const { container } = render(ui);
      expect(container.querySelector("form")).toBeNull();
      expect(container.querySelector('input[type="email"]')).toBeNull();
      const link = screen
        .getByText("components.common.header.contactUs")
        .closest("a");
      expect(link).toHaveAttribute("href", "/contact");
    },
  );
});
