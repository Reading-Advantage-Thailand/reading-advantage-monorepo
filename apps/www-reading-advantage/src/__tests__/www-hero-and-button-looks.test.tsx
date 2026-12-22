import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MathAdvantage from "@/app/[locale]/(marketing)/products/math-advantage/page";
import BlendedLearning from "@/app/[locale]/(marketing)/services/blended-learning/page";

/* Track www_change_list_20261027: a readable second button and a hero of two lines. */

vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    fill: _fill,
    ...props
  }: ComponentProps<"img"> & { priority?: boolean; fill?: boolean }) => <img {...props} />,
}));

vi.mock("@/locales/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the second button of the last Blended Learning banner", () => {
  it("has white text on a dark blue ground, and the reverse on hover", async () => {
    render(await BlendedLearning());
    const classes = screen.getByRole("link", { name: /cta\.button2|Talk to Us/ }).className.split(" ");
    for (const name of ["bg-sky-800", "border-white", "text-white", "hover:bg-white", "hover:text-sky-800"]) {
      expect(classes).toContain(name);
    }
    expect(classes).not.toContain("bg-background");
  });
});

describe("the Math Advantage hero", () => {
  it("gives the subtitle and the description a line each", async () => {
    render(await MathAdvantage({ params: Promise.resolve({ locale: "en" }) }));
    for (const text of [/hero\.subtitle$|2027 School Year$/, /hero\.description$|knowledge graph\.$/]) {
      expect(screen.getByText(text).classList).toContain("block");
    }
  });
});
