import type { Metadata } from "next";
import "./globals.css";
import { ReactNode } from "react";
import { LocaleProvider } from "@/providers/locale-provider";
import { getMessages } from "next-intl/server";
import { SITE_DESCRIPTION } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL("https://reading-advantage.com"),
  title: "Reading Advantage (Thailand) - Innovative EdTech Solutions",
  description: SITE_DESCRIPTION,
  keywords:
    "curriculum publisher, printed workbooks, English learning, Tutor Advantage, coding bootcamp, Thailand education",
  authors: [{ name: "Reading Advantage Thailand" }],
  openGraph: {
    title: "Reading Advantage Thailand - Innovative EdTech Solutions",
    description: SITE_DESCRIPTION,
    images: ["/images/teacher-at-board.png"],
    url: "https://reading-advantage.com",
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
  const { locale } = await params;
  const messages = await getMessages();
  return (
    <html lang={locale} suppressHydrationWarning={true}>
      <body className="bg-sky-50 text-sky-800 min-h-screen font-sans">
        <LocaleProvider locale={locale} messages={messages}>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
