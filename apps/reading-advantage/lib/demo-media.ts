import type { Article } from "@/components/models/article-model";
import { getGcsTtsAudioUrl } from "@/lib/gcs-url";

const DEMO_LESSON_PREFIX = "/demo-lesson";
const GCS_IMAGE_BASE =
  "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/images";

// Review-only manifest. P2.10 supplies the media files; this map contains no
// bytes and generates no media. A file not listed here keeps its GCS URL.
const DEMO_MEDIA_MANIFEST: Record<string, string> = {
  "demo-lesson.mp3": "demo-lesson/demo-lesson-1.mp3",
  "demo-lesson-1.mp3": "demo-lesson/demo-lesson-1.mp3",
  "demo-lesson-2.mp3": "demo-lesson/demo-lesson-2.mp3",
  "demo-lesson-3.mp3": "demo-lesson/demo-lesson-3.mp3",
};

// The seeded id recorded in the signed-in browser evidence, plus the
// synthetic ids used by local fixtures. Real demo rows are marked by the
// seed with topic "demo-lesson".
const DEMO_ARTICLE_IDS = new Set([
  "8b4778e3-679b-436f-914c-113e70966e25",
  "article-1",
]);

/**
 * Checks whether an article belongs to the local demo seed.
 * @param article The article id and optional seeded topic marker.
 * @returns True for seeded demo articles, otherwise false.
 */
export function isDemoArticle(
  article: Pick<Article, "id"> & { topic?: string | null },
): boolean {
  return (
    DEMO_ARTICLE_IDS.has(article.id) ||
    article.id.startsWith("demo-") ||
    article.topic === "demo-lesson"
  );
}

/**
 * Resolves a lesson audio file to the review manifest path or its GCS URL.
 * @param file The timepoint file name.
 * @param cacheKey Optional cache-busting key for the GCS fallback.
 * @returns The local demo path when listed, otherwise the GCS audio URL.
 */
export function resolveDemoMediaUrl(
  file: string,
  cacheKey?: string | number,
): string {
  if (file.startsWith("/") || /^https?:\/\//.test(file)) {
    return file;
  }
  if (Object.hasOwn(DEMO_MEDIA_MANIFEST, file)) {
    return `/${DEMO_MEDIA_MANIFEST[file]}`;
  }
  return getGcsTtsAudioUrl(file, cacheKey);
}

/**
 * Resolves a lesson cover image to the review path or its GCS URL.
 * @param article The article shown in the lesson introduction.
 * @returns The local demo cover path for demo articles, otherwise the GCS image URL.
 */
export function resolveDemoCoverUrl(
  article: Pick<Article, "id"> & { topic?: string | null },
): string {
  if (isDemoArticle(article)) {
    return `${DEMO_LESSON_PREFIX}/cover.webp`;
  }
  return `${GCS_IMAGE_BASE}/${article.id}.png`;
}
