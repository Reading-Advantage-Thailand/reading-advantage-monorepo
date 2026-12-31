"use client";

import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocale } from "next-intl";
import { LanguageSwitch } from "@reading-advantage/ui/company-header";

export function LanguageSwitcher() {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();

  return (
    <LanguageSwitch
      current={locale}
      onSelect={(next) => router.replace(pathname, { locale: next })}
    />
  );
}
