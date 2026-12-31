import { isUuid, mapIdValue } from "@reading-advantage/db/legacy-ids";
import { LESSON_PATH } from "./lesson-address";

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
