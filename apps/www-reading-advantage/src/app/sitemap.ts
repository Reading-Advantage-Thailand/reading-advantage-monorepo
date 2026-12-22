import type { MetadataRoute } from "next";
import { isPrivacyLocale } from "@/content/privacy";
import { routing } from "@/i18n/routing";
import { getAllBlogPosts, getBlogPostLocales } from "@/lib/blog";
import { SITE_ORIGIN } from "@/lib/seo";

/** The public pages that each language has. */
const PAGE_PATHS = [
  "",
  "/about",
  "/blog",
  "/case-studies",
  "/contact",
  "/features",
  "/mastery-advantage",
  "/pricing",
  "/products",
  "/products/codecamp-advantage",
  "/products/math-advantage",
  "/products/primary-advantage",
  "/products/reading-advantage",
  "/products/science-advantage",
  "/products/stem-advantage",
  "/products/storytime-advantage",
  "/products/tutor-advantage",
  "/products/zhongwen-advantage",
  "/services",
  "/services/blended-learning",
  "/services/managed-service",
];

/**
 * Builds /sitemap.xml: each public page, and each blog post in the languages
 * that have its file.
 * @returns One entry for each address.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const perLocale = await Promise.all(
    routing.locales.map(async (locale) => {
      const posts = await getAllBlogPosts(locale);
      return [
        ...PAGE_PATHS,
        ...(isPrivacyLocale(locale) ? ["/privacy"] : []),
        ...posts
          .filter((post) => getBlogPostLocales(post.slug).includes(locale))
          .map((post) => `/blog/${post.slug}`),
      ].map((path) => ({ url: `${SITE_ORIGIN}/${locale}${path}` }));
    }),
  );
  return perLocale.flat();
}
