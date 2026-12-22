"use client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useChangeLocale,
  useCurrentLocale,
  useScopedI18n,
} from "@/locales/client";
import { usePathname } from "@/locales/navigation";
import { Locale, localeNames } from "@/config/locale-config";
import { isPrivacyLocale } from "@/content/privacy";

const PRIVACY_PATH = "/privacy";

export function LocaleSwitcher() {
  const t = useScopedI18n("components.localeSwitcher");
  const changeLocale = useChangeLocale(/* { preserveSearchParams: true } */);

  // Get the current locale
  const currentLocale = useCurrentLocale();
  const pathname = usePathname();

  // The privacy page has English and Thai text only, so it offers only those.
  const offeredLocales = (Object.keys(localeNames) as Locale[]).filter(
    (locale) => pathname !== PRIVACY_PATH || isPrivacyLocale(locale),
  );
  const selectedLocale =
    offeredLocales.find((locale) => locale === currentLocale) ??
    offeredLocales[0];

  // Move the current locale to the front of the array
  const sortedLocales = [
    ...offeredLocales.filter((locale) => locale === selectedLocale),
    ...offeredLocales.filter((locale) => locale !== selectedLocale),
  ];

  return (
    <Select
      defaultValue={selectedLocale}
      onValueChange={(locale) => changeLocale(locale as Locale)}
    >
      <SelectTrigger className="w-25 bg-white border-sky-100 text-black focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-sky-50  font-medium">
        <SelectValue placeholder={t("select")} />
      </SelectTrigger>
      <SelectContent>
        {sortedLocales.map((locale) => (
          <SelectItem key={locale} value={locale}>
            {t(locale as Locale)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
