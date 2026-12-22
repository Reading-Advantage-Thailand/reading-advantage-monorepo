/**
 * Header layout checks for the www site.
 *
 * Track: www_change_list_20261027. At each width the header shows either the
 * full menu or the phone menu. In the full menu no two boxes touch, no item
 * takes two lines, and nothing leaves the screen.
 */
import { expect, test, type Page } from "@playwright/test";

const LOCALES = ["en", "th", "zh"] as const;
const MENU_PATHS = ["", "/products", "/mastery-advantage", "/services", "/features", "/pricing", "/blog", "/about", "/contact"];
const MIN_GAP_PX = 8;

/**
 * Reads the boxes of the header from left to right.
 * @param page The page to measure.
 * @returns The menu state, the gaps between boxes, and the faults of the text.
 */
function measure(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector("header") as HTMLElement;
    const seen = (element: Element) => element.getClientRects().length > 0;
    const links = [...header.querySelectorAll("nav a")].filter(seen);
    const menuButton = header.querySelector('button[aria-haspopup="dialog"]') as Element;
    const contact = [...header.querySelectorAll('a[href$="/contact"]')].filter(
      (link) => !link.closest("nav") && seen(link),
    );
    const first = seen(menuButton) ? [menuButton] : [];
    const boxes = [
      ...first,
      header.querySelector("img") as Element,
      ...links,
      header.querySelector('[role="combobox"]') as Element,
      ...contact,
    ].map((element) => element.getBoundingClientRect());
    const lineCount = (element: Element) => {
      const range = document.createRange();
      range.selectNodeContents(element.firstChild as Node);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
    };
    return {
      items: links.length,
      phoneMenu: seen(menuButton),
      contactButtons: contact.length,
      gaps: boxes.slice(1).map((box, index) => box.left - boxes[index].right),
      twoLines: [...links, ...contact].filter((link) => lineCount(link) > 1).map((link) => link.textContent),
      leftEdge: Math.min(...boxes.map((box) => box.left)),
      rightOverflow: Math.max(...boxes.map((box) => box.right)) - document.documentElement.clientWidth,
      sidewaysScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

for (const locale of LOCALES) {
  for (const width of [1024, 1200, 1280, 1366]) {
    test(`header at ${width} px in ${locale}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${locale}`);
      await page.evaluate(() => document.fonts.ready);
      const header = await measure(page);

      if (width >= 1280) expect(header.phoneMenu).toBe(false);
      expect(header.items).toBe(header.phoneMenu ? 0 : MENU_PATHS.length);
      expect(header.contactButtons).toBe(header.phoneMenu ? 0 : 1);
      // The phone header has three boxes with wide space between them.
      expect(Math.min(...header.gaps)).toBeGreaterThanOrEqual(MIN_GAP_PX);
      expect(header.twoLines).toEqual([]);
      expect(header.leftEdge).toBeGreaterThanOrEqual(0);
      expect(header.rightOverflow).toBeLessThanOrEqual(0);
      expect(header.sidewaysScroll).toBeLessThanOrEqual(0);
    });
  }

  for (const width of [390, 980]) {
    test(`phone menu at ${width} px in ${locale} shows every item`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/${locale}`);
      const trigger = page.locator('header button[aria-haspopup="dialog"]');
      await expect(trigger).toBeVisible();
      // A click before hydration does nothing, so click until the panel opens.
      await expect(async () => {
        await trigger.click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
      }).toPass();

      const links = page.getByRole("dialog").locator("nav a");
      await expect(links).toHaveCount(MENU_PATHS.length + 1);
      for (const [index, path] of [...MENU_PATHS, "/contact"].entries()) {
        await expect(links.nth(index)).toHaveAttribute("href", `/${locale}${path}`);
        await expect(links.nth(index)).toBeInViewport();
      }
    });
  }
}
