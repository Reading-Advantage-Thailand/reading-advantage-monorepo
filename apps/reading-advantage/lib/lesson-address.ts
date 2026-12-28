import { isUuid, mapIdValue } from "@reading-advantage/db/legacy-ids";

const LESSON_PATH = /^\/student\/(read|lesson)\/([A-Za-z0-9-]+)\/?$/;

/**
 * Reports whether a path without its locale is the address of one student lesson.
 * @param path Path without the locale segment.
 * @returns True for a student read or lesson address that names an article.
 */
export function isLessonPath(path: string): boolean {
  return LESSON_PATH.test(path);
}

/**
 * Gives today's address for a lesson address with an older article id, as printed books carry it.
 * @param path Path without the locale segment.
 * @returns The path with the current article id, or null when the path needs no change.
 */
export function currentLessonPath(path: string): string | null {
  const [, kind, id] = LESSON_PATH.exec(path) ?? [];
  if (!id || isUuid(id)) return null;
  return `/student/${kind}/${mapIdValue("articles", id)}`;
}
