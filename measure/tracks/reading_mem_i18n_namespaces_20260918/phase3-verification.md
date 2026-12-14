# Phase 3 verification: agent jsdom check (Primary)

Track `reading_mem_i18n_namespaces_20260918`. Phase: `Phase 3: Primary Advantage`. Date: 2026-12-15. Evidence class: provider integrity in jsdom (no browser rendering; Task 4.3 supplies the browser evidence).

## Method

For `th` and `vi`, the check renders the real provider chain of the route in Vitest jsdom: the real `RootLayout` provider (root selection after the request overlay), then the real `LocaleProvider` of `(student)/student`. It reads the deepest client context. The control is the full effective catalogue of the locale, with the real `vi` public fallback.

The expected prefixes of each route come from the independent source scan (`scanPrimaryApp().inventory()`, client sites that reach the route).

For every leaf under each expected prefix, the check compares the split value with the control value. It rejects an empty label (the control is non-empty and the split value is empty), a raw key (the value equals its own path), and any difference from the control. It then reads each leaf through the real `useTranslations().raw(path)` under a second provider with an `onError` counter and rejects any error.

The check ran as a temporary Vitest file. It was not committed.

## Result

| Locale | Route | Prefixes | Absent in control | Leaves checked | Differ from control | Empty labels | Raw keys | next-intl errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| th | student/home | 4 | 0 | 61 | 0 | 0 | 0 | 0 |
| th | student/read | 5 | 0 | 114 | 0 | 0 | 0 | 0 |
| th | student/lesson/[id] | 41 | 0 | 998 | 0 | 0 | 0 | 0 |
| vi | student/home | 4 | 0 | 61 | 0 | 0 | 0 | 0 |
| vi | student/read | 5 | 0 | 114 | 0 | 0 | 0 | 0 |
| vi | student/lesson/[id] | 41 | 0 | 998 | 0 | 0 | 0 | 0 |

All six rows show zero differences, zero empty labels, zero raw keys and zero errors. The split context equals the full render for every checked leaf. Headings and controls match the control render.
