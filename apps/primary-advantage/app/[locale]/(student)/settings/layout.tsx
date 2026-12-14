import { LocaleProvider } from "@/components/providers/locale-provider";
import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { assertLayoutRole } from "@/lib/layout-guard";
import { protectedRoutes } from "@/lib/route-policies";

export default async function SettingsPageLayout({ children }: BaseAppLayoutProps) {
  await assertLayoutRole(protectedRoutes["/settings"]);
  return (
    <LocaleProvider layout="(student)/settings">
      <AppLayout settings>
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
