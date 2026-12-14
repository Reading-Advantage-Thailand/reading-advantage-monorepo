import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { settingsPageConfig } from "@/configs/settings-page-config";
import { LocaleProvider } from "@/components/providers/locale-provider";

export default async function LevelPageLayout({
  children,
  params,
}: BaseAppLayoutProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <LocaleProvider locale={locale} layout="(student)/level">
      <AppLayout
        disableSidebar={true}
        disableProgressBar={true}
        mainNavConfig={settingsPageConfig.mainNav}
        sidebarNavConfig={settingsPageConfig.sidebarNav}
      >
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
