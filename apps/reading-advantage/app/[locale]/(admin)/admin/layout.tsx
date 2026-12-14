import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { adminPageConfig } from "@/configs/admin-page-config";
import { Role } from "@/lib/enums";
import { requireRole } from "@/lib/auth-guard";
import { LocaleProvider } from "@/components/providers/locale-provider";

export default async function AdminLayout({
  children,
  params,
}: BaseAppLayoutProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireRole([Role.SYSTEM, Role.ADMIN]);

  return (
    <LocaleProvider locale={locale} layout="(admin)/admin">
      <AppLayout
        mainNavConfig={adminPageConfig.mainNav}
        sidebarNavConfig={adminPageConfig.sidebarNav}
        disableLeaderboard={true}
      >
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
