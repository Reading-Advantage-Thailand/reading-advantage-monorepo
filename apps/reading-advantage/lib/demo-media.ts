import type { Article } from "@/components/models/article-model";
import { getGcsTtsAudioUrl } from "@/lib/gcs-url";

const DEMO_LESSON_PREFIX = "/demo-lesson";
const GCS_IMAGE_BASE =
  "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/images";

// Review-only manifest. P2.10 supplies the media files; this map contains no
// bytes and generates no media. A file not listed here keeps its GCS URL.
const DEMO_MEDIA_MANIFEST: Record<string, string> = {
  "demo-lesson.mp3": "demo-lesson/demo-lesson.mp3",
};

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
  if (DEMO_MEDIA_MANIFEST[file]) {
    return `${DEMO_LESSON_PREFIX}/${file}`;
  }
  return getGcsTtsAudioUrl(file, cacheKey);
}

/**
 * Resolves a lesson cover image to the review path or its GCS URL.
 * @param article The article shown in the lesson introduction.
 * @returns The local demo cover path for demo articles, otherwise the GCS image URL.
 */
export function resolveDemoCoverUrl(article: Pick<Article, "id">): string {
  if (article.id.startsWith("demo-") || article.id === "article-1") {
    return `${DEMO_LESSON_PREFIX}/cover.webp`;
  }
  return `${GCS_IMAGE_BASE}/${article.id}.png`;
}
