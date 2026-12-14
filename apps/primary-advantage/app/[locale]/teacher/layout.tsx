import { LocaleProvider } from "@/components/providers/locale-provider";
import AppLayout, { BaseAppLayoutProps } from "@/components/shared/app-layout";
import { assertLayoutRole } from "@/lib/layout-guard";
import { protectedRoutes } from "@/lib/route-policies";

export default async function TeacherHomeLayout({
  children,
}: BaseAppLayoutProps) {
  await assertLayoutRole(protectedRoutes["/teacher"]);
  return (
    <LocaleProvider layout="teacher">
      <AppLayout area="teacher">
        {children}
      </AppLayout>
    </LocaleProvider>
  );
}
