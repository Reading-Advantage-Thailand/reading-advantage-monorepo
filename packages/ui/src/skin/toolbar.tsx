import type { LinkComponent } from "./chrome";
import { ART } from "./places";

/** The Forge icon of each student tab and menu item. */
export const NAV_ART: Record<string, string> = {
  home: ART.banner,
  read: ART.scroll,
  games: ART.sharpBlade,
  me: ART.chest,
  assignments: ART.noticeBoard,
  sentences: ART.scroll,
  vocabulary: ART.gem,
  reports: ART.gem,
  history: ART.campfire,
};

/** One tab of the toolbar. */
export type ToolbarTab = { key: string; href: string; match?: readonly string[] };

/** One item of the signpost. */
export type SignpostItem = { title: string; href: string };

/** The words of the navigation, from the app. */
export type ToolbarLabels = { mainNavigation: string; tabs: Record<string, string>; items: Record<string, string> };

/** The props of the toolbar and the signpost. */
export type NavProps = {
  tabs: readonly ToolbarTab[];
  items: readonly SignpostItem[];
  pathname: string;
  LinkComponent: LinkComponent;
  labels: ToolbarLabels;
};

/**
 * Picks the active key from the pathname. The longest matching prefix wins; a prefix matches
 * the exact path or the path plus a slash.
 * @param entries The keys and their prefixes.
 * @param pathname The current path.
 * @returns The active key, or undefined.
 */
function activeKey(entries: { key: string; prefixes: readonly string[] }[], pathname: string): string | undefined {
  let best: { key: string; length: number } | undefined;
  for (const entry of entries) {
    for (const prefix of entry.prefixes) {
      if ((pathname === prefix || pathname.startsWith(`${prefix}/`)) && (!best || prefix.length > best.length)) {
        best = { key: entry.key, length: prefix.length };
      }
    }
  }
  return best?.key;
}

/**
 * The wooden toolbar of the student shell (phones; hidden from 1024 px): the tabs with Forge
 * icons. The active tab gets aria-current="page".
 * @param props.tabs The visible tabs; the app filters them by permission.
 * @param props.pathname The current path.
 * @param props.LinkComponent The app link.
 * @param props.labels The words of the navigation.
 * @returns The toolbar.
 */
export function Toolbar({ tabs, pathname, LinkComponent: Link, labels }: NavProps) {
  const current = activeKey(
    tabs.map((tab) => ({ key: tab.key, prefixes: [tab.href, ...(tab.match ?? [])] })),
    pathname,
  );
  return (
    <nav aria-label={labels.mainNavigation} data-bottom-nav="" className="cq-toolbar fixed inset-x-0 bottom-0 z-40 h-(--bottom-nav-h) pb-(--safe-bottom) lg:hidden">
      <ul className="mx-auto grid h-full max-w-lg auto-cols-fr grid-flow-col">
        {tabs.map((tab) => (
          <li key={tab.key} className="h-full">
            <Link href={tab.href} aria-current={tab.key === current ? "page" : undefined} className="flex h-full flex-col items-center justify-center gap-0.5 px-1 py-0.5">
              <img src={NAV_ART[tab.key] ?? ART.scroll} alt="" />
              <span className="max-w-full truncate">{labels.tabs[tab.key]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The signpost of the student shell (desktop): every menu item as a plank on a post.
 * @param props.items The visible items; the app filters them by permission.
 * @param props.pathname The current path.
 * @param props.LinkComponent The app link.
 * @param props.labels The words of the navigation.
 * @returns The signpost navigation.
 */
export function Signpost({ items, pathname, LinkComponent: Link, labels }: NavProps) {
  const current = activeKey(
    items.map((item) => ({ key: item.title, prefixes: [item.href] })),
    pathname,
  );
  return (
    <nav aria-label={labels.mainNavigation} className="cq-signpost">
      {items.map((item) => (
        <Link key={item.title} href={item.href} aria-current={item.title === current ? "page" : undefined}>
          <img src={NAV_ART[item.title] ?? ART.scroll} alt="" />
          {labels.items[item.title]}
        </Link>
      ))}
    </nav>
  );
}
