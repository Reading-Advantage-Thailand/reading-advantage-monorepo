import { LocaleProvider } from "@/components/providers/locale-provider";
import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { assertLayoutRole } from "@/lib/layout-guard";
import { protectedRoutes } from "@/lib/route-policies";

export default async function SystemHomeLayout({
  children,
}: BaseAppLayoutProps) {
  await assertLayoutRole(protectedRoutes["/system"]);
  return (
    <LocaleProvider layout="system">
      <AppLayout area="system">
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
