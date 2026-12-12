# Live www review: the school buyer’s path to a demo

**3 high, 11 medium, 4 low.** The most important fixes are the Science demo link, the home demo handoff, and the Managed Service article link.

**Coverage:** 178 English and Thai content URLs at `https://www.reading-advantage.com`. Each language had 20 marketing pages, seven blog lists, and 62 posts. Chromium inspected 177 localized pages at 390 × 844 and all 178 at 1440 × 900.

Across content, linked error pages, and discovery URLs, the browser attempted 260 distinct paths at each width. It captured 519 of 520 route-width combinations. This report retains 20 screenshots from those visits. Some show a section of the full page at its original width.

**Limits:** `/en/features` timed out after 35 seconds on the phone. The review did not repeat the visit. No header, footer, or application route identified a separate legal page. The browser inspected 54 linked tag errors, without requesting another 303 encoded tag variants. The app has no tag page. The review treated unprefixed links to known pages as aliases.

The review covered the public game entry at `/experience/index.html`, not gameplay. It did not open external destinations, load external video frames, or activate a contact, checkout, or subscription control. It did not test delivery, booking confirmation, or authentication.

### How to read the evidence

- Replace `{locale}` with `en` or `th`. “Both” means the two requested widths or languages.
- The review compared the rendered pages with `apps/www-reading-advantage/DESIGN.md` and the app’s design rules. It used a touch context on the phone.
- Each inspection included a full-page capture, an accessibility tree, heading levels, image alternatives, link destinations, and visible control dimensions.
- The keyboard check used up to 15 Tab presses per page. It recorded focus order, position, outline, and shadow. It did not certify every focus state.
- Contrast checks used computed colors on solid backgrounds and screenshot samples on the Storytime gradient. They do not cover every pixel or interaction state.
- Source references identify the relevant checkout files. Browser observations describe production. Source inspection did not replace a live visit.

## High impact

### G-1 · Give the Science demo action a working destination

**F-01 — Page:** `/{locale}/products/science-advantage` · **Width:** both · **Language:** both · **Impact:** high

**Screenshots:** `measure/tracks/www_ux_review_20261212/screenshots/science-demo.webp`, `measure/tracks/www_ux_review_20261212/screenshots/science-form.webp`

**What is wrong:** “Request Demo” points to `#waitlist`, but the page source has no matching target. The visible email form has no submission handler, destination, or named email field.

**Fix:** Route the demo action to the existing contact channel with the Science program selected. Remove the inactive form from the inquiry path.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:89,399–410`

### G-2 · Keep the purpose of the home demo request

**F-02 — Page:** `/{locale}` → `/{locale}/contact` · **Width:** both · **Language:** both · **Impact:** high

**Screenshots:** `measure/tracks/www_ux_review_20261212/screenshots/home-demo.webp`, `measure/tracks/www_ux_review_20261212/screenshots/contact-entry.webp`

**What is wrong:** “Book a 20-min demo” opens a generic contact page. Its main action opens a support email without a subject or any indication of a demo request.

**Fix:** Carry the demo selection into the contact page and its email action. Make the next step visible on arrival.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/(home)/page.tsx:135,428`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.tsx:57–61`

### G-3 · Repair the article link to Managed Service

**F-03 — Page:** `/{locale}/blog/ep-programs-is-the-roi-worth-it` · **Width:** both · **Language:** both · **Impact:** high

**Screenshots:** `measure/tracks/www_ux_review_20261212/screenshots/service-article.webp`, `measure/tracks/www_ux_review_20261212/screenshots/service-404.webp`

**What is wrong:** The article directs interested schools to `/products/managed-services`. That path returned HTTP 404 in both languages; `/services/managed-service` returned HTTP 200.

**Fix:** Point the article’s service link and its product metadata to the localized Managed Service page.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/en/ep-programs-is-the-roi-worth-it.md:7,122`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/posts/th/ep-programs-is-the-roi-worth-it.md:7,96`

## Medium impact

### G-4 · Repair the secondary Blended Learning action

**F-04 — Page:** `/{locale}/services/blended-learning` · **Width:** both · **Language:** both · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/blended-contact.webp`

**What is wrong:** “Talk to Us” has white text on white, with 1:1 contrast. Its link opens case studies instead of contact; the adjacent “Get Started” link does reach contact.

**Fix:** Match the secondary action to its destination. Give its label and icon visible contrast before hover or focus.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/services/blended-learning/page.tsx:341–351`

### G-5 · Make LINE available on the buyer’s phone

**F-05 — Page:** `/{locale}/contact` · **Width:** 390 · **Language:** both · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/contact-line.webp`

**What is wrong:** The LINE contact card asks the buyer to scan a QR code displayed on the same phone. Neither the image nor its caption opens LINE.

**Fix:** Add a tap target for the verified LINE destination beside the QR code. Keep the code for buyers using another device.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/contact/page.tsx:168–184`

### G-6 · Put the school inquiry beside the prices

**F-06 — Page:** `/{locale}/pricing` · **Width:** 390 · **Language:** both · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/pricing.webp`

**What is wrong:** The first in-content school inquiry starts 4,279 pixels down in English and 4,078 in Thai. A buyer reading the prices must scroll or open the menu.

**Fix:** Place the existing school inquiry action beside the price table. Keep the action at the end for readers who continue.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/pricing/page.tsx:79–96,201`

### G-7 · Enlarge frequently used touch targets

**F-07 — Page:** `/{locale}`, `/{locale}/contact`, shared header · **Width:** 390 · **Language:** both · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/home-demo.webp`

**What is wrong:** The menu measures 36 × 36 pixels. The language control measures 100 × 36, and the home demo action measures 40 pixels high.

**Fix:** Give these controls a hit area of at least 44 × 44 CSS pixels. Apply the same minimum to the contact buttons.

**Source:** `apps/www-reading-advantage/src/components/ui/button.tsx:28–32`; `apps/www-reading-advantage/src/components/layout/header.tsx:94`

### G-8 · Stop linking topics to missing pages

**F-08 — Page:** `/{locale}/blog/[slug]` → `/{locale}/blog/tag/[tag]` · **Width:** both · **Language:** both · **Impact:** medium

**Screenshots:** `measure/tracks/www_ux_review_20261212/screenshots/post-tags.webp`, `measure/tracks/www_ux_review_20261212/screenshots/thai-tag.webp`

**What is wrong:** Article topics look and behave like links. All 54 tested destinations returned HTTP 404, including the English phonics tag and the Thai AI tag.

**Fix:** Display topics as text until a public topic list exists. Render a link only for a topic with a working destination.

**Source:** `apps/www-reading-advantage/src/components/blog/blog-tags.tsx:11–18`

### G-9 · Give buyers a route out of a 404

**F-09 — Page:** `/{locale}/ux-review-missing-page` and broken public links · **Width:** both · **Language:** both · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/thai-404.webp`

**What is wrong:** The error page has no links or navigation. The Thai URL also shows “This page could not be found.” and has no document language.

**Fix:** Provide a localized error page with working home and contact links. Set the document language for each locale.

**Source:** `apps/www-reading-advantage/src/app/[locale]/layout.tsx:35–44` (integration point; this route tree has no custom error page for missing content)

### G-10 · Identify the language of fallback articles

**F-10 — Page:** `/th/blog/ai-education-evolution`, `/th/blog/the-forgetting-curve` · **Width:** both · **Language:** th · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/thai-article.webp`

**What is wrong:** Both Thai URLs serve English article text under a Thai document language. One begins “Mastering AI-Generated Language Learning Content”.

**Fix:** Identify English fallback content before the reader opens it. Set the article language independently of the surrounding navigation.

**Source:** `apps/www-reading-advantage/src/lib/blog.ts:100–105`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/[slug]/page.tsx:183–196`

### G-11 · Localize the blog controls

**F-11 — Page:** `/th/blog`, `/th/blog/page/[page]`, `/th/blog/[slug]` · **Width:** both · **Language:** th · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/thai-blog.webp`

**What is wrong:** The Thai blog list displays “Contact Us” and an English introduction. Thai article pages display “Back to Blog”.

**Fix:** Use approved locale resources for the introduction and controls. Check both the first list and subsequent lists.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/page.tsx`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/page/[page]/page.tsx:103–106`; `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/[slug]/page.tsx:166`

### G-12 · Increase contrast in the Storytime introduction

**F-12 — Page:** `/{locale}/products/storytime-advantage` · **Width:** both · **Language:** both · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/storytime.webp`

**What is wrong:** Light text crosses a bright amber gradient. At one phone sample beside the heading, even pure white gives only 1.82:1 contrast.

**Fix:** Use the dark Storytime text color on the light surface. Verify 4.5:1 for body text and 3:1 for large text across the gradient.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/storytime-advantage/page.tsx:48–63`

### G-13 · Give keyboard users one direct path to the content

**F-13 — Page:** `/{locale}`, `/{locale}/pricing`, `/{locale}/contact` · **Width:** both · **Language:** both · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/desktop-header.webp`

**What is wrong:** Desktop users tab through 13 header controls before reaching page content. No skip link appears, and the contact and pricing trees contain nested main landmarks.

**Fix:** Add a first-focus skip link to one main landmark. Give the marketing shell sole ownership of that landmark.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/layout.tsx:14–19`; `apps/www-reading-advantage/src/components/layout/header.tsx:88`

### G-14 · Separate the sitemap and robots file from locale pages

**F-14 — Page:** `/sitemap.xml`, `/robots.txt` · **Width:** both · **Language:** both (shared URLs) · **Impact:** medium

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/sitemap.webp`

**What is wrong:** Both URLs returned the English home page with HTTP 200. Their document languages were `sitemap.xml` and `robots.txt`; following the sitemap page’s blog link returned HTTP 500.

**Fix:** Serve the correct machine-readable files at both URLs. Reject unsupported locale prefixes before rendering marketing pages.

**Source:** `apps/www-reading-advantage/src/app/[locale]/layout.tsx:35–40`; `apps/www-reading-advantage/src/i18n.ts:5–9`; `apps/www-reading-advantage/src/proxy.ts:45–47`

## Low impact

### G-15 · Keep one main article heading

**F-15 — Page:** `/{locale}/blog/[slug]` · **Width:** both · **Language:** both · **Impact:** low

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/article-title.webp`

**What is wrong:** All 124 localized article pages had at least two level-one headings. Some announce the title a third time before the first section.

**Fix:** Keep one article title at level one. Start the article sections at level two.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/blog/[slug]/page.tsx:162,183,196`; `apps/www-reading-advantage/src/components/blog/blog-header.tsx:23`

### G-16 · Diagnose the slow first view on Science

**F-16 — Page:** `/en/products/science-advantage` · **Width:** 1440 · **Language:** en · **Impact:** low

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/science-desktop.webp`

**What is wrong:** The largest visible content painted at 4.54 seconds on this visit. The desktop median across localized content was 0.63 seconds.

**Fix:** Identify the largest paint element and its request timing in a controlled test. Optimize the confirmed bottleneck before changing other assets.

**Source:** `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx:60–102` (first-view section; the measurement does not establish the cause)

### G-17 · Apply the specified interface font

**F-17 — Page:** `/{locale}` and shared marketing layout · **Width:** both · **Language:** both · **Impact:** low

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/desktop-header.webp`

**What is wrong:** The computed body font starts with `ui-sans-serif, system-ui`. The stack contains no Geist family, although the design specifies Geist for interface text.

**Fix:** Apply the specified font at the shared layout. Retain a suitable fallback for Thai glyphs.

**Source:** `apps/www-reading-advantage/src/app/[locale]/layout.tsx:39–40`

### G-18 · Make footer contact details actionable

**F-18 — Page:** `/{locale}/contact` and shared footer · **Width:** both · **Language:** both · **Impact:** low

**Screenshot:** `measure/tracks/www_ux_review_20261212/screenshots/footer.webp`

**What is wrong:** The footer displays the support email and phone number as plain text. A buyer there must copy a detail or find another contact control.

**Fix:** Link both displayed details to their existing email and telephone destinations.

**Source:** `apps/www-reading-advantage/src/components/common/footer.tsx:69–75`

## Top 5

1. **F-01 · Science:** The demo link has no matching target, and the email form has no submission connection.
2. **F-02 · Home → Contact:** A buyer who requests a demo reaches general support with no demo selection.
3. **F-03 · EP article:** The main Managed Service link ends at a 404 in both languages.
4. **F-04 · Blended Learning:** Buyers cannot read “Talk to Us” on its white button, and the link opens case studies.
5. **F-05 · Contact:** Buyers cannot open LINE directly from the QR card on their phones.

## Passes

- All 355 successful localized content visits declared the correct document language for their route. See F-10 for the article language exception.
- No successful localized phone page exceeded the 390-pixel document width. All inspected image elements on those pages had an `alt` attribute.
- The Primary product page supplied descriptive Thai image alternatives. The shared header exposed a named menu control on phones.
- Desktop keyboard focus followed the visible header order. Header links showed a native outline, and the language control showed a focus ring.
- Contact exposed email and telephone links. The pricing table and the linked Managed Service destination rendered at both widths in both languages.

## Speed and coverage

Navigation load measures the browser’s load event. Largest contentful paint (LCP) and cumulative layout shift (CLS) cover the initial observation window before keyboard interaction. Each figure comes from one unthrottled visit in a shared browser context per width. These are observations, not field percentiles.

| Localized content | Successful visits | Median load | Median LCP | Median CLS | Largest initial CLS |
| --- | ---: | ---: | ---: | ---: | ---: |
| 390 × 844 | 177 | 0.92 s | 0.96 s | 0 | 0.031, English About |
| 1440 × 900 | 178 | 0.93 s | 0.63 s | 0 | 0.122, English Blended Learning |

The URL inventory included all nine product details, both service details, Mastery, and every published English and Thai blog list and post. The bare root resolved to `/th` in this session. No observed top-level redirect required a visit to another host.

<details>
<summary>Measurements for each localized route</summary>

Each cell gives load time in milliseconds, LCP in milliseconds, and initial CLS, in that order.

| Route | English 390 | Thai 390 | English 1440 | Thai 1440 |
| --- | ---: | ---: | ---: | ---: |
| `/{locale}` | 3653 / 2680 / 0.000 | 1404 / 592 / 0.000 | 3585 / 2616 / 0.000 | 1383 / 580 / 0.000 |
| `/{locale}/about` | 936 / 532 / 0.031 | 880 / 948 / 0.000 | 901 / 540 / 0.022 | 910 / 1024 / 0.020 |
| `/{locale}/blog` | 1201 / 1044 / 0.000 | 925 / 1012 / 0.000 | 1279 / 560 / 0.000 | 919 / 584 / 0.000 |
| `/{locale}/case-studies` | 936 / 560 / 0.000 | 919 / 580 / 0.000 | 937 / 580 / 0.000 | 913 / 588 / 0.000 |
| `/{locale}/contact` | 922 / 496 / 0.000 | 877 / 520 / 0.000 | 951 / 536 / 0.000 | 892 / 560 / 0.000 |
| `/{locale}/features` | Timeout | 908 / 552 / 0.000 | 1445 / 1060 / 0.000 | 924 / 584 / 0.000 |
| `/{locale}/mastery-advantage` | 2168 / 2060 / 0.000 | 1394 / 952 / 0.000 | 993 / 1000 / 0.000 | 979 / 1008 / 0.000 |
| `/{locale}/pricing` | 879 / 492 / 0.000 | 904 / 576 / 0.000 | 890 / 496 / 0.000 | 897 / 548 / 0.000 |
| `/{locale}/products` | 942 / 992 / 0.000 | 906 / 1008 / 0.000 | 951 / 1024 / 0.021 | 909 / 1040 / 0.021 |
| `/{locale}/products/codecamp-advantage` | 1010 / 556 / 0.000 | 929 / 700 / 0.000 | 927 / 980 / 0.008 | 927 / 968 / 0.008 |
| `/{locale}/products/math-advantage` | 1075 / 520 / 0.000 | 1005 / 564 / 0.000 | 975 / 980 / 0.004 | 1025 / 992 / 0.004 |
| `/{locale}/products/primary-advantage` | 980 / 536 / 0.000 | 931 / 548 / 0.000 | 931 / 524 / 0.000 | 921 / 556 / 0.000 |
| `/{locale}/products/reading-advantage` | 1078 / 1028 / 0.000 | 1047 / 980 / 0.000 | 999 / 1040 / 0.010 | 1025 / 996 / 0.013 |
| `/{locale}/products/science-advantage` | 2715 / 1920 / 0.000 | 1012 / 568 / 0.000 | 4497 / 4540 / 0.007 | 1039 / 956 / 0.012 |
| `/{locale}/products/stem-advantage` | 1044 / 584 / 0.000 | 1029 / 556 / 0.000 | 984 / 996 / 0.006 | 1027 / 992 / 0.007 |
| `/{locale}/products/storytime-advantage` | 1041 / 1088 / 0.000 | 918 / 972 / 0.000 | 991 / 1052 / 0.000 | 926 / 988 / 0.000 |
| `/{locale}/products/tutor-advantage` | 943 / 508 / 0.000 | 920 / 548 / 0.000 | 2081 / 2144 / 0.001 | 970 / 1032 / 0.001 |
| `/{locale}/products/zhongwen-advantage` | 1048 / 504 / 0.000 | 995 / 552 / 0.000 | 987 / 980 / 0.000 | 1034 / 972 / 0.007 |
| `/{locale}/services` | 909 / 532 / 0.000 | 889 / 536 / 0.000 | 935 / 584 / 0.000 | 900 / 572 / 0.000 |
| `/{locale}/services/blended-learning` | 876 / 944 / 0.000 | 910 / 1008 / 0.000 | 909 / 1060 / 0.122 | 884 / 1016 / 0.084 |
| `/{locale}/services/managed-service` | 2718 / 2768 / 0.000 | 2100 / 2148 / 0.000 | 2672 / 3052 / 0.015 | 933 / 1036 / 0.015 |
| `/{locale}/blog/1-district-1-quality-school` | 966 / 552 / 0.000 | 910 / 996 / 0.000 | 963 / 560 / 0.000 | 922 / 620 / 0.000 |
| `/{locale}/blog/5-skills-every-thai-graduate-needs-by-2030` | 948 / 1008 / 0.000 | 932 / 1008 / 0.000 | 916 / 560 / 0.000 | 929 / 1036 / 0.000 |
| `/{locale}/blog/a-five-year-old-reads-by-herself` | 1012 / 632 / 0.000 | 925 / 1088 / 0.000 | 907 / 1056 / 0.000 | 921 / 1080 / 0.000 |
| `/{locale}/blog/ai-education-evolution` | 899 / 520 / 0.000 | 928 / 564 / 0.000 | 913 / 552 / 0.000 | 932 / 600 / 0.000 |
| `/{locale}/blog/ai-slops-vs-authentic-content` | 3059 / 2576 / 0.000 | 921 / 1032 / 0.000 | 3103 / 2624 / 0.000 | 944 / 632 / 0.000 |
| `/{locale}/blog/beyond-doctor-or-engineer` | 932 / 548 / 0.000 | 942 / 1016 / 0.000 | 913 / 544 / 0.000 | 921 / 1024 / 0.000 |
| `/{locale}/blog/beyond-the-backpacker` | 920 / 536 / 0.000 | 934 / 1020 / 0.000 | 916 / 552 / 0.000 | 934 / 616 / 0.000 |
| `/{locale}/blog/cartoon-zombie-vocabulary-challenge` | 894 / 516 / 0.000 | 925 / 992 / 0.000 | 945 / 556 / 0.000 | 928 / 604 / 0.000 |
| `/{locale}/blog/case-study-the-bilingual-breakthrough` | 898 / 988 / 0.000 | 963 / 1052 / 0.000 | 923 / 996 / 0.000 | 943 / 1052 / 0.000 |
| `/{locale}/blog/coding-for-non-coders` | 899 / 524 / 0.000 | 940 / 592 / 0.000 | 900 / 540 / 0.000 | 921 / 596 / 0.000 |
| `/{locale}/blog/coding-is-the-new-english` | 887 / 512 / 0.000 | 916 / 576 / 0.000 | 909 / 548 / 0.000 | 925 / 620 / 0.000 |
| `/{locale}/blog/copter-star-speller-2d` | 911 / 520 / 0.000 | 925 / 548 / 0.000 | 919 / 560 / 0.000 | 954 / 624 / 0.000 |
| `/{locale}/blog/digital-safety-more-than-just-a-password` | 898 / 968 / 0.000 | 938 / 1012 / 0.000 | 933 / 1000 / 0.000 | 925 / 1020 / 0.000 |
| `/{locale}/blog/english-vs-chinese-which-first` | 919 / 548 / 0.000 | 921 / 1004 / 0.000 | 944 / 568 / 0.000 | 922 / 604 / 0.000 |
| `/{locale}/blog/ep-programs-is-the-roi-worth-it` | 964 / 1424 / 0.000 | 914 / 992 / 0.000 | 912 / 980 / 0.000 | 961 / 652 / 0.000 |
| `/{locale}/blog/every-lesson-has-a-next-lesson` | 903 / 948 / 0.000 | 908 / 1008 / 0.000 | 916 / 1032 / 0.000 | 932 / 1052 / 0.000 |
| `/{locale}/blog/fah-vocabulary-typing-survivor` | 887 / 508 / 0.000 | 904 / 1012 / 0.000 | 910 / 544 / 0.000 | 935 / 604 / 0.000 |
| `/{locale}/blog/fake-news-in-the-family-chat` | 896 / 516 / 0.000 | 927 / 584 / 0.000 | 908 / 548 / 0.000 | 940 / 616 / 0.000 |
| `/{locale}/blog/five-minutes-on-the-sofa` | 895 / 992 / 0.000 | 926 / 1068 / 0.000 | 909 / 1004 / 0.000 | 933 / 1052 / 0.000 |
| `/{locale}/blog/from-user-to-creator` | 913 / 1000 / 0.000 | 1050 / 1124 / 0.000 | 924 / 992 / 0.000 | 926 / 1020 / 0.000 |
| `/{locale}/blog/future-education-ai` | 896 / 516 / 0.000 | 928 / 576 / 0.000 | 930 / 564 / 0.000 | 933 / 616 / 0.000 |
| `/{locale}/blog/her-pencil-stops-the-tablet-stays-closed` | 935 / 1024 / 0.000 | 924 / 1024 / 0.000 | 927 / 1024 / 0.000 | 945 / 1056 / 0.000 |
| `/{locale}/blog/is-it-lazy-or-is-it-burnout` | 921 / 544 / 0.000 | 906 / 980 / 0.000 | 917 / 568 / 0.000 | 958 / 636 / 0.000 |
| `/{locale}/blog/math-isnt-about-numbers-its-about-logic` | 883 / 940 / 0.000 | 902 / 1004 / 0.000 | 927 / 1008 / 0.000 | 966 / 644 / 0.000 |
| `/{locale}/blog/math-phobia-the-intergenerational-curse` | 913 / 512 / 0.000 | 946 / 572 / 0.000 | 918 / 560 / 0.000 | 940 / 612 / 0.000 |
| `/{locale}/blog/nobody-interrupts-her-while-she-reads` | 883 / 1016 / 0.000 | 934 / 996 / 0.000 | 925 / 568 / 0.000 | 938 / 1072 / 0.000 |
| `/{locale}/blog/page/2` | 985 / 1100 / 0.000 | 987 / 1108 / 0.000 | 995 / 628 / 0.000 | 1015 / 672 / 0.000 |
| `/{locale}/blog/page/3` | 1002 / 1068 / 0.000 | 1017 / 1080 / 0.000 | 1055 / 692 / 0.000 | 1025 / 680 / 0.000 |
| `/{locale}/blog/page/4` | 960 / 1008 / 0.000 | 1017 / 1088 / 0.000 | 994 / 624 / 0.000 | 1046 / 704 / 0.000 |
| `/{locale}/blog/page/5` | 971 / 1008 / 0.000 | 1003 / 1076 / 0.000 | 970 / 596 / 0.000 | 1019 / 680 / 0.000 |
| `/{locale}/blog/page/6` | 963 / 1020 / 0.000 | 1051 / 1120 / 0.000 | 995 / 632 / 0.000 | 1022 / 676 / 0.000 |
| `/{locale}/blog/page/7` | 995 / 1044 / 0.000 | 1010 / 1072 / 0.000 | 974 / 616 / 0.000 | 1137 / 788 / 0.000 |
| `/{locale}/blog/raising-a-multilingual-child` | 914 / 532 / 0.000 | 922 / 568 / 0.000 | 916 / 568 / 0.000 | 941 / 612 / 0.000 |
| `/{locale}/blog/rote-learnings-expiration-date` | 910 / 524 / 0.000 | 904 / 552 / 0.000 | 916 / 560 / 0.000 | 953 / 624 / 0.000 |
| `/{locale}/blog/science-of-storytelling` | 1228 / 1280 / 0.000 | 915 / 1008 / 0.000 | 911 / 964 / 0.000 | 945 / 1032 / 0.000 |
| `/{locale}/blog/screen-time-consumption-vs-creation` | 913 / 528 / 0.000 | 943 / 592 / 0.000 | 911 / 556 / 0.000 | 926 / 600 / 0.000 |
| `/{locale}/blog/she-chooses-the-words-she-keeps` | 930 / 1012 / 0.000 | 937 / 1052 / 0.000 | 905 / 988 / 0.000 | 939 / 1056 / 0.000 |
| `/{locale}/blog/she-taps-nest-and-hears-it` | 905 / 1004 / 0.000 | 912 / 1036 / 0.000 | 912 / 1004 / 0.000 | 934 / 1052 / 0.000 |
| `/{locale}/blog/solving-the-forgotten-summer` | 926 / 544 / 0.000 | 936 / 588 / 0.000 | 941 / 580 / 0.000 | 961 / 632 / 0.000 |
| `/{locale}/blog/stem-vs-steam` | 888 / 948 / 0.000 | 911 / 988 / 0.000 | 904 / 980 / 0.000 | 940 / 612 / 0.000 |
| `/{locale}/blog/the-1-percent-club` | 917 / 532 / 0.000 | 933 / 980 / 0.000 | 921 / 564 / 0.000 | 936 / 620 / 0.000 |
| `/{locale}/blog/the-2026-tech-stack-for-students` | 893 / 1324 / 0.000 | 936 / 1024 / 0.000 | 912 / 976 / 0.000 | 924 / 1020 / 0.000 |
| `/{locale}/blog/the-advantage-engine-kst-srs` | 927 / 544 / 0.000 | 910 / 560 / 0.000 | 941 / 580 / 0.000 | 927 / 600 / 0.000 |
| `/{locale}/blog/the-art-of-critical-reading` | 923 / 956 / 0.000 | 1624 / 1680 / 0.000 | 913 / 984 / 0.000 | 1001 / 1104 / 0.000 |
| `/{locale}/blog/the-dek-d-generation` | 889 / 512 / 0.000 | 1020 / 1508 / 0.000 | 915 / 556 / 0.000 | 918 / 588 / 0.000 |
| `/{locale}/blog/the-demographic-crisis-and-your-school` | 940 / 1012 / 0.000 | 941 / 1028 / 0.000 | 903 / 540 / 0.000 | 929 / 1036 / 0.000 |
| `/{locale}/blog/the-distance-learning-gap` | 922 / 520 / 0.000 | 938 / 584 / 0.000 | 914 / 568 / 0.000 | 935 / 608 / 0.000 |
| `/{locale}/blog/the-ef-english-index-reality-check` | 889 / 508 / 0.000 | 912 / 560 / 0.000 | 959 / 592 / 0.000 | 952 / 600 / 0.000 |
| `/{locale}/blog/the-forgetting-curve` | 892 / 1000 / 0.000 | 917 / 1028 / 0.000 | 904 / 540 / 0.000 | 935 / 588 / 0.000 |
| `/{locale}/blog/the-future-of-the-quality-school` | 894 / 516 / 0.000 | 917 / 560 / 0.000 | 913 / 552 / 0.000 | 943 / 612 / 0.000 |
| `/{locale}/blog/the-gifted-trap` | 913 / 972 / 0.000 | 916 / 996 / 0.000 | 910 / 552 / 0.000 | 920 / 596 / 0.000 |
| `/{locale}/blog/the-line-that-settled-the-class` | 908 / 996 / 0.000 | 905 / 1028 / 0.000 | 915 / 1000 / 0.000 | 930 / 1064 / 0.000 |
| `/{locale}/blog/the-managed-school-a-success-story` | 922 / 988 / 0.000 | 929 / 1024 / 0.000 | 933 / 572 / 0.000 | 939 / 604 / 0.000 |
| `/{locale}/blog/the-paperwork-trap` | 896 / 516 / 0.000 | 901 / 548 / 0.000 | 946 / 584 / 0.000 | 943 / 616 / 0.000 |
| `/{locale}/blog/the-pisa-crisis` | 905 / 1000 / 0.000 | 912 / 1016 / 0.000 | 916 / 1008 / 0.000 | 944 / 596 / 0.000 |
| `/{locale}/blog/the-play-based-learning-lie` | 894 / 520 / 0.000 | 904 / 552 / 0.000 | 902 / 540 / 0.000 | 936 / 612 / 0.000 |
| `/{locale}/blog/the-roi-of-education` | 932 / 996 / 0.000 | 914 / 988 / 0.000 | 908 / 968 / 0.000 | 934 / 1012 / 0.000 |
| `/{locale}/blog/the-science-of-curiosity` | 912 / 540 / 0.000 | 942 / 588 / 0.000 | 940 / 580 / 0.000 | 950 / 628 / 0.000 |
| `/{locale}/blog/the-tcas-burnout` | 917 / 536 / 0.000 | 915 / 552 / 0.000 | 905 / 544 / 0.000 | 941 / 620 / 0.000 |
| `/{locale}/blog/the-teacher-who-said-she-could-not-teach-english` | 890 / 1012 / 0.000 | 928 / 1012 / 0.000 | 932 / 568 / 0.000 | 931 / 1052 / 0.000 |
| `/{locale}/blog/the-tutoring-epidemic` | 921 / 528 / 0.000 | 912 / 568 / 0.000 | 908 / 552 / 0.000 | 940 / 620 / 0.000 |
| `/{locale}/blog/today-the-stories-open` | 943 / 536 / 0.000 | 909 / 548 / 0.000 | 913 / 556 / 0.000 | 931 / 604 / 0.000 |
| `/{locale}/blog/tutors-vs-mentors` | 909 / 960 / 0.000 | 925 / 1012 / 0.000 | 912 / 988 / 0.000 | 946 / 1020 / 0.000 |
| `/{locale}/blog/welcome-to-our-blog` | 912 / 956 / 0.000 | 914 / 556 / 0.000 | 911 / 964 / 0.000 | 924 / 584 / 0.000 |
| `/{locale}/blog/why-12-years-of-english-fails` | 892 / 512 / 0.000 | 910 / 564 / 0.000 | 918 / 552 / 0.000 | 941 / 616 / 0.000 |
| `/{locale}/blog/why-pisa-scores-are-a-symptom-not-the-disease` | 895 / 956 / 0.000 | 912 / 992 / 0.000 | 912 / 980 / 0.000 | 953 / 628 / 0.000 |
| `/{locale}/blog/why-your-school-needs-an-advantage` | 922 / 988 / 0.000 | 903 / 988 / 0.000 | 916 / 1000 / 0.000 | 951 / 1044 / 0.000 |
| `/{locale}/blog/your-advantage-starts-today` | 905 / 980 / 0.000 | 926 / 996 / 0.000 | 931 / 984 / 0.000 | 941 / 1024 / 0.000 |

</details>
