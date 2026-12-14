import { teacherPageConfig } from "@/configs/teacher-page-config";
import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { Role } from "@/lib/enums";
import { requireRole } from "@/lib/auth-guard";
import { LocaleProvider } from "@/components/providers/locale-provider";

export default async function TeacherHomeLayout({
  children,
  params,
}: BaseAppLayoutProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireRole([Role.SYSTEM, Role.TEACHER, Role.ADMIN]);

  return (
    <LocaleProvider locale={locale} layout="(teacher)/teacher">
      <AppLayout
        mainNavConfig={teacherPageConfig.mainNav}
        sidebarNavConfig={teacherPageConfig.teacherSidebarNav}
        disableLeaderboard={true}
      >
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
