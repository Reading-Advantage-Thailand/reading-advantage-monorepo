import * as React from "react";

/** Properties of the header that every company app shows. */
export interface CompanyHeaderProps {
  /** Name of the app that the person is in. */
  appName: string;
  /** Links of the app, as anchor or router link elements. */
  nav?: React.ReactNode;
  /** The language switch, when the app has more than one language. */
  language?: React.ReactNode;
  /** Name of the signed-in person. Without it, no user menu shows. */
  userName?: string;
  /** Called when the person selects the sign-out item of the user menu. */
  onSignOut?: () => void;
  /** Text of the sign-out item. */
  signOutLabel?: string;
  /** Address of the Accounts page that lists the other apps. */
  appsHref?: string;
  /** Text of the link to the other apps. */
  appsLabel?: string;
  /** Extra content at the end of the header, such as a fault message or a sign-in link. */
  children?: React.ReactNode;
}

/**
 * Renders the shared company header.
 * @param props App name, links, language switch, user menu and the link to the other apps.
 * @returns The header element.
 */
export function CompanyHeader({
  appName,
  nav,
  language,
  userName,
  onSignOut,
  signOutLabel = "Sign out",
  appsHref,
  appsLabel = "All apps",
  children,
}: CompanyHeaderProps) {
  return (
    <header className="ra-header">
      <div className="ra-header-inner">
        <a className="ra-app-name" href="/">
          {appName}
        </a>
        {nav ? <nav className="ra-nav">{nav}</nav> : null}
        <div className="ra-header-end">
          {children}
          {appsHref ? <a href={appsHref}>{appsLabel}</a> : null}
          {language}
          {userName !== undefined && onSignOut ? (
            <details className="ra-menu">
              <summary>{userName}</summary>
              <div className="ra-menu-panel">
                <button type="button" onClick={onSignOut}>
                  {signOutLabel}
                </button>
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/** Properties of the English and Thai switch. */
export interface LanguageSwitchProps {
  /** Language of the current page. */
  current: string;
  /** Called with the language that the person selects. */
  onSelect: (language: "en" | "th") => void;
}

/**
 * Renders the switch between English and Thai.
 * @param props The current language and the change handler.
 * @returns A group of two buttons.
 */
export function LanguageSwitch({ current, onSelect }: LanguageSwitchProps) {
  return (
    <div className="ra-language" role="group" aria-label="Language switcher">
      <button
        type="button"
        onClick={() => onSelect("en")}
        aria-label="Switch to English"
        aria-current={current === "en" ? true : undefined}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => onSelect("th")}
        aria-label="เปลี่ยนเป็นภาษาไทย"
        aria-current={current === "th" ? true : undefined}
      >
        ไทย
      </button>
    </div>
  );
}
