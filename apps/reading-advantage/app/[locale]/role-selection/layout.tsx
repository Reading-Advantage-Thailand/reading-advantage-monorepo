import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { indexPageConfig } from "@/configs/index-page-config";
import { LocaleProvider } from "@/components/providers/locale-provider";

export default async function StudentHomeLayout({
  children,
  params,
}: BaseAppLayoutProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  // Disable sidebar for Role Selection to avoid premature widget rendering
  return (
    <LocaleProvider locale={locale} layout="role-selection">
      <AppLayout
        disableSidebar={true}
        disableProgressBar={true}
        mainNavConfig={indexPageConfig.mainNav}
      >
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
