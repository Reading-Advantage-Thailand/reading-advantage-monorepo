# Phase 2 verification: agent jsdom check (Reading)

Track `reading_mem_i18n_namespaces_20260918`. Phase: `Phase 2: Reading Advantage`. Date: 2026-12-14. Evidence class: provider integrity in jsdom (no browser rendering; Task 4.3 supplies the browser evidence).

## Method

For `th` and `vi`, the check renders the real `LocaleProvider` chain of the route (`root` then `(student)/student`) in jest jsdom. It reads the deepest client context. The control is the full effective catalogue of the locale.

The expected prefixes of each route come from the independent source scan (`scanReadingApp().inventory()`, client sites that reach the route). For the T-1 exception, the scanned prefix `pages.teacher` becomes `pages.teacher.AssignmentPage` in the student chain.

For every leaf under each expected prefix, the check compares the split value with the control value. It rejects an empty label (the control is non-empty and the split value is empty), a raw key (the value equals its own path), and any difference from the control. It then reads each leaf through the real `useTranslations(prefix).raw(leaf)` with an `onError` counter and rejects any error.

The check ran as a temporary jest file. It was not committed.

## Result

| Locale | Route | Prefixes | Absent in control | Leaves checked | Differ from control | Empty labels | Raw keys | next-intl errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| th | student/dashboard | 7 | 0 | 1062 | 0 | 0 | 0 | 0 |
| th | student/read | 3 | 0 | 609 | 0 | 0 | 0 | 0 |
| th | student/lesson/[articleId] | 10 | 0 | 1069 | 0 | 0 | 0 | 0 |
| vi | student/dashboard | 7 | 0 | 1062 | 0 | 0 | 0 | 0 |
| vi | student/read | 3 | 0 | 609 | 0 | 0 | 0 | 0 |
| vi | student/lesson/[articleId] | 10 | 0 | 1068 | 0 | 0 | 0 | 0 |

All six rows show zero differences, zero empty labels, zero raw keys and zero errors. The split context equals the full render for every checked leaf. Headings and controls match the control render.
