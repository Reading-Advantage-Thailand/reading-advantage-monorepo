# After measurement: Reading (Phase 2)

Track `reading_mem_i18n_namespaces_20260918`. This file holds the Reading result of Task 2.4. Task 4.1 repeats the measurement on the final candidate and replaces this file.

`node "$T/measure.mjs" --assert-groups --app reading`: exit 0. 475 cases checked; 165 in the student chain. T-1 holds: each `(student)/student` case holds `pages.teacher.AssignmentPage` and no other teacher, admin or system group. Exact allowed groups and no forbidden path in every locale.

`node "$T/measure.mjs" --compare --app reading` (T-3):

# Comparison

Candidate revision: `38bd54152dfa0044e34213172c8446aa7f537237`. Baseline revision: `ccfa94681245ede0a42817c52ee994fcf9430e7a`. Node `v24.19.0`. zlib `1.3.2.1-motley-3246f1b`.

## reading

| Locale | Cases | Baseline raw | Candidate raw | Raw change | Baseline gzip | Candidate gzip | Gzip change | Smallest raw saving |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| en | 95 | 12,939,095 | 5,240,503 | -7,698,592 | 3,673,365 | 1,492,404 | -2,180,961 | 42,326 |
| th | 95 | 24,496,795 | 9,991,170 | -14,505,625 | 4,715,800 | 1,967,399 | -2,748,401 | 78,412 |
| cn | 95 | 12,179,475 | 4,787,089 | -7,392,386 | 4,211,540 | 1,734,696 | -2,476,844 | 29,182 |
| tw | 95 | 12,190,210 | 4,902,690 | -7,287,520 | 4,240,420 | 1,777,000 | -2,463,420 | 40,299 |
| vi | 95 | 15,752,900 | 6,392,357 | -9,360,543 | 4,313,570 | 1,793,759 | -2,519,811 | 51,083 |

T-3 holds: no case grows in raw or gzip bytes.

# After measurement: Primary (Phase 3)

This section holds the Primary result of Task 3.4. Task 4.1 repeats the measurement on the final candidate and replaces this file.

`node "$T/measure.mjs" --assert-groups --app primary`: exit 0. 660 cases checked; 265 in the student chain. T-2 holds: each `(student)/student` case holds `TeacherStudents` and no other `Teacher*`, `teacher`, `Admin*`, `System*` or `Public*` group. Exact allowed groups and no forbidden path in every locale.

`node "$T/measure.mjs" --compare --app primary` (T-3):

Candidate revision: `cd6552aa85347a507ad3e3afdd867d7cd125d259`. Baseline revision: `ccfa94681245ede0a42817c52ee994fcf9430e7a`. Node `v24.19.0`. zlib `1.3.2.1-motley-3246f1b`.

## primary

| Locale | Cases | Baseline raw | Candidate raw | Raw change | Baseline gzip | Candidate gzip | Gzip change | Smallest raw saving |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| en | 132 | 20,378,952 | 6,534,701 | -13,844,251 | 5,991,216 | 1,968,087 | -4,023,129 | 72,101 |
| th | 132 | 37,269,540 | 12,126,784 | -25,142,756 | 7,247,856 | 2,402,754 | -4,845,102 | 127,931 |
| cn | 132 | 19,720,932 | 6,255,938 | -13,464,994 | 6,571,884 | 2,201,479 | -4,370,405 | 70,815 |
| tw | 132 | 19,718,292 | 6,252,991 | -13,465,301 | 6,632,604 | 2,223,163 | -4,409,441 | 70,710 |
| vi | 132 | 23,784,156 | 7,751,051 | -16,033,105 | 6,547,596 | 2,180,606 | -4,366,990 | 83,084 |

T-3 holds: no case grows in raw or gzip bytes.
