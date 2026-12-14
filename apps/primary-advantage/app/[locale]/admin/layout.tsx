import { LocaleProvider } from "@/components/providers/locale-provider";
import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { assertLayoutRole } from "@/lib/layout-guard";
import { protectedRoutes } from "@/lib/route-policies";

export default async function AdminHomeLayout({
  children,
}: BaseAppLayoutProps) {
  await assertLayoutRole(protectedRoutes["/admin"]);
  return (
    <LocaleProvider layout="admin">
      <AppLayout area="admin">
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
