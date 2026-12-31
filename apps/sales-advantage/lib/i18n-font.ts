import { Noto_Sans_Thai } from "next/font/google";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["latin", "thai"],
});

/**
 * Returns the CSS class string for the body element based on locale.
 * Thai font is always included because Thai content (chat tutor responses,
 * UI labels) appears on any locale page via next-intl.
 * @param _locale The current locale ("en" or "th").
 * @returns The CSS class of the font.
 */
export function getBodyFontClass(_locale: string): string {
  return notoSansThai.className;
}
