import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { systemPageConfig } from "@/configs/system-page-config";
import { Role } from "@/lib/enums";
import { requireRole } from "@/lib/auth-guard";
import { LocaleProvider } from "@/components/providers/locale-provider";

export default async function LevelPageLayout({
  children,
  params,
}: BaseAppLayoutProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireRole([Role.SYSTEM]);

  return (
    <LocaleProvider locale={locale} layout="(system)/system">
      <AppLayout
        disableProgressBar={true}
        mainNavConfig={systemPageConfig.mainNav}
        sidebarNavConfig={systemPageConfig.systemSidebarNav}
        disableLeaderboard={true}
      >
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
