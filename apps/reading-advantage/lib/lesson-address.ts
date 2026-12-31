import { z } from "zod";
import { localeConfig } from "@/configs/locale-config";
import { safeReturnPath } from "./return-path";

/**
 * Keeps the lesson only in the current setup address.
 * @param stage The next setup page or the completed test.
 * @param value The requested lesson address.
 * @param fallback The usual destination without a lesson.
 * @returns The next local address.
 */
export function lessonDestination(
  stage: "role-selection" | "level" | "complete",
  value: unknown,
  fallback: string,
): string {
  const parsed = z.string().safeParse(value);
  if (!parsed.success || safeReturnPath(parsed.data) !== parsed.data) return fallback;
  const path = parsed.data;
  const locale = path.split("/")[1];
  if (!localeConfig.locales.includes(locale) || !isLessonPath(path.slice(locale.length + 1))) {
    return fallback;
  }
  if (stage === "complete") return path;
  return `/${locale}/${stage}?${new URLSearchParams({ redirect: path })}`;
}

/**
 * Builds the address of the same page in another language, with a pending lesson in that language.
 * @param path Path without the locale segment.
 * @param search The query string of the current address.
 * @param locale The chosen language.
 * @returns The path, with the lesson when the query holds one.
 */
export function languageChangePath(path: string, search: string, locale: string): string {
  const lesson = lessonDestination("complete", new URLSearchParams(search).get("redirect"), "");
  if (!lesson) return path;
  const redirect = lesson.replace(/^\/[^/]+/, `/${locale}`);
  return `${path}?${new URLSearchParams({ redirect })}`;
}

/** A student read or lesson path without its locale: the kind and the article id. */
export const LESSON_PATH = /^\/student\/(read|lesson)\/([A-Za-z0-9-]+)\/?$/;

/**
 * Reports whether a path without its locale is the address of one student lesson.
 * @param path Path without the locale segment.
 * @returns True for a student read or lesson address that names an article.
 */
export function isLessonPath(path: string): boolean {
  return LESSON_PATH.test(path);
}
