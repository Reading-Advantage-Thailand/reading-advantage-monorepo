"use client";

import { Link } from "@/i18n/navigation";
import { COMPANY_ACCOUNTS_URL } from "@reading-advantage/auth/public-url";
import { useAuth } from "@reading-advantage/auth-client";
import { CompanyHeader } from "@reading-advantage/ui/company-header";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LanguageSwitcher } from "./language-switcher";

export function Header() {
  const t = useTranslations("navigation");
  const { user, isAuthenticated, logout } = useAuth();
  const [logoutError, setLogoutError] = useState(false);

  async function handleLogout() {
    setLogoutError(false);
    try {
      await logout();
    } catch {
      setLogoutError(true);
    }
  }

  return (
    <CompanyHeader
      appName="Sales Advantage"
      nav={
        isAuthenticated ? (
          <>
            <Link href="/">{t("dashboard")}</Link>
            {user?.role === "SALES_ADMIN" && <Link href="/admin">{t("admin")}</Link>}
          </>
        ) : null
      }
      language={<LanguageSwitcher />}
      userName={isAuthenticated ? (user?.name ?? user?.username ?? "") : undefined}
      onSignOut={handleLogout}
      signOutLabel={t("logout")}
      appsHref={COMPANY_ACCOUNTS_URL}
      appsLabel={t("allApps")}
    >
      {logoutError ? (
        <p role="alert" className="ra-header-notice">
          {t("logoutError")}
        </p>
      ) : null}
    </CompanyHeader>
  );
}
