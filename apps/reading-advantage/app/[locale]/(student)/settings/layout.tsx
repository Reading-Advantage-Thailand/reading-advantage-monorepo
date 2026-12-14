import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { settingsPageConfig } from "@/configs/settings-page-config";
import { LocaleProvider } from "@/components/providers/locale-provider";

export default async function SettingsPageLayout({
  children,
  params,
}: BaseAppLayoutProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <LocaleProvider locale={locale} layout="(student)/settings">
      <AppLayout
        mainNavConfig={settingsPageConfig.mainNav}
        sidebarNavConfig={settingsPageConfig.sidebarNav}
        disableLeaderboard={true}
      >
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
