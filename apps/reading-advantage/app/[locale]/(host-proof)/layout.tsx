import { ReactNode } from "react";
import { LocaleProvider } from "@/components/providers/locale-provider";

/**
 * Minimal layout for host-proof testing surfaces.
 * Keeps the page outside the (student) sidebar/i18n-heavy layout so the
 * cartridge client can render without pulling in app-wide navigation
 * widgets that require full locale message configuration.
 */
export default async function HostProofLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <LocaleProvider locale={locale} layout="(host-proof)">
      {children}
    </LocaleProvider>
  );
}
