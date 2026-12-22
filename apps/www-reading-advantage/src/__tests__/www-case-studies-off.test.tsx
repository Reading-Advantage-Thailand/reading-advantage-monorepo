import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import BlendedLearning from "@/app/[locale]/(marketing)/services/blended-learning/page";
import Footer from "@/components/common/footer";
import { Header } from "@/components/layout/header";

/* Track www_change_list_20261027: /case-studies is off the site. Its page file stays. */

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

vi.mock("@/switcher/locale-switcher", () => ({ LocaleSwitcher: () => null }));

/**
 * Lists the source files that a reader can get, without tests and without the page itself.
 * @param directory The folder to walk.
 * @returns The absolute paths.
 */
function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (["__tests__", "case-studies", "testing", "test"].includes(entry.name)) return [];
    const full = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(tsx?|md|json)$/.test(entry.name) && !entry.name.includes(".test.") ? [full] : [];
  });
}

/**
 * Collects the link targets of a rendered element.
 * @param root The element to read.
 * @returns Each href.
 */
function hrefs(root: ParentNode): string[] {
  return [...root.querySelectorAll("a")].map((link) => link.getAttribute("href") ?? "");
}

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

describe("/case-studies is off the site", () => {
  it("is in no menu and no footer", async () => {
    const header = render(<Header />);
    const footer = render(await Footer());
    for (const link of [...hrefs(header.container), ...hrefs(footer.container)]) {
      expect(link).not.toContain("case-studies");
    }
    expect(hrefs(header.container)).toContain("/blog");
    expect(hrefs(footer.container)).toContain("/contact");
  });

  it("is not in the site map", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.filter((url) => url.includes("case-studies"))).toEqual([]);
  });

  it("sends the second Blended Learning button to the contact page", async () => {
    const { container } = render(await BlendedLearning());
    expect(hrefs(container).filter((link) => link.includes("case-studies"))).toEqual([]);
    const button = screen.getByRole("link", { name: /cta\.button2|Talk to Us/ });
    expect(button.getAttribute("href")).toBe("/contact");
  });

  it("is named by no other source file", () => {
    const named = sourceFiles(resolve(process.cwd(), "src")).filter((file) =>
      /["'(]\/case-studies/.test(readFileSync(file, "utf8")),
    );
    expect(named).toEqual([]);
  });
});
