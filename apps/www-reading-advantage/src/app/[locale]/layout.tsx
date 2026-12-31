import type { Metadata } from "next";
import "./globals.css";
import { ReactNode } from "react";
import { LocaleProvider } from "@/providers/locale-provider";
import { getLocale, getMessages } from "next-intl/server";
import { SITE_DESCRIPTION, SITE_ORIGIN } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: "Reading Advantage (Thailand) - Innovative EdTech Solutions",
  description: SITE_DESCRIPTION,
  keywords:
    "curriculum publisher, printed workbooks, English learning, Tutor Advantage, coding bootcamp, Thailand education",
  authors: [{ name: "Reading Advantage Thailand" }],
  openGraph: {
    title: "Reading Advantage Thailand - Innovative EdTech Solutions",
    description: SITE_DESCRIPTION,
    images: ["/images/teacher-at-board.png"],
    url: SITE_ORIGIN,
  },
};

/**
 * Renders the locale shell and provides the resolved messages to its children.
 * @param props The locale route parameters and page content.
 * @returns The locale layout tree.
 */
export default async function RootLayout({
  params,
  children,
}: {
  params: Promise<{ locale: string }>;
  children: ReactNode;
}) {
  // vinext gives an unknown address this layout without a locale segment.
  const locale = (await params).locale ?? (await getLocale());
  const messages = await getMessages();
  return (
    <html lang={locale} suppressHydrationWarning={true}>
      <body className="bg-sky-50 text-sky-800 min-h-screen font-sans">
        <LocaleProvider locale={locale} messages={messages}>
          {children}
        </LocaleProvider>
        <script
          defer
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon='{"token":"9b24cdfe225a4afb8eb93a48ccfef735"}'
        />
      </body>
    </html>
  );
}
