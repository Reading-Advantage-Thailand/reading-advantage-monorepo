// Page harness for the subject skin pack baseline (Task 1.1). It is not a test file.
// It renders the student home, the lesson page at base step 3, and the games catalogue,
// and it reads and writes files under the active or archived track folder (A9).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act, render } from "@testing-library/react";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { vi } from "vitest";
import { withMessages } from "@/components/__tests__/helpers/render-with-messages";
import StudentHomePage from "@/app/[locale]/(student)/student/home/page";
import LessonPage from "@/app/[locale]/(student)/student/lesson/[id]/page";
import PrimaryStudentGamesPage from "@/app/[locale]/(student)/student/games/(catalog)/page";

/** The track id whose baseline files this harness reads and writes. */
export const SUBJECT_SKIN_TRACK_ID = "subject_skin_packs_20261215";

/** The fixture article id of the lesson baseline. */
export const LESSON_ARTICLE_ID = "article-1";

/** The names of the three baseline HTML files. */
export const BASELINE_NAMES = ["home.html", "lesson.html", "games.html"] as const;

/** One baseline file name. */
export type BaselineName = (typeof BASELINE_NAMES)[number];

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

/**
 * Resolves the track folder. It reads `measure/tracks/<id>` first and falls back to
 * `measure/archive/<id>`, so a test survives the archive move (A9).
 * @param trackId The track id.
 * @returns The absolute path of the track folder.
 * @throws When neither the active nor the archived folder exists.
 */
export function resolveTrackDir(trackId: string): string {
  const active = path.join(REPO_ROOT, "measure", "tracks", trackId);
  if (fs.existsSync(active)) return active;
  const archived = path.join(REPO_ROOT, "measure", "archive", trackId);
  if (fs.existsSync(archived)) return archived;
  throw new Error(`track folder not found for ${trackId}`);
}

/**
 * Reads one baseline HTML file of the track.
 * @param name The baseline file name.
 * @param trackId The track id; defaults to the subject skin pack track.
 * @returns The baseline HTML text.
 */
export function readBaseline(name: BaselineName, trackId: string = SUBJECT_SKIN_TRACK_ID): string {
  return fs.readFileSync(path.join(resolveTrackDir(trackId), "baseline", name), "utf8");
}

/**
 * Writes one baseline HTML file of the track. It creates the baseline folder when needed.
 * @param name The baseline file name.
 * @param html The baseline HTML text.
 * @param trackId The track id; defaults to the subject skin pack track.
 */
export function writeBaseline(name: BaselineName, html: string, trackId: string = SUBJECT_SKIN_TRACK_ID): void {
  const folder = path.join(resolveTrackDir(trackId), "baseline");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, name), html);
}

const MONTH_YEAR_RE =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/g;
const ISO_DATE_RE = /\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?/g;
const USE_ID_REACT19_RE = /«[^»\n]*»/g;
const USE_ID_REACT18_RE = /:r[0-9a-z]+:/gi;
const USE_ID_UNDERSCORE_RE = /_r_[0-9a-z]+_/gi;

/**
 * Normalises volatile HTML parts only: request ids, dates, and React `useId` values.
 * It keeps every `/rpg/subjects/` URL and every class that starts with `subject-`, so a
 * pack leak shows in the comparison (test-strategy A7).
 * @param html The rendered HTML.
 * @returns The normalised HTML.
 */
export function normaliseHtml(html: string): string {
  return html
    .replace(/data-request-id="[^"]*"/g, 'data-request-id="REQUEST_ID"')
    .replace(MONTH_YEAR_RE, "DATE")
    .replace(ISO_DATE_RE, "DATE")
    .replace(USE_ID_REACT19_RE, "USE_ID")
    .replace(USE_ID_REACT18_RE, "USE_ID")
    .replace(USE_ID_UNDERSCORE_RE, "USE_ID");
}

/**
 * Renders one React element through the English message tree and captures its HTML.
 * @param element The element to render.
 * @returns The normalised HTML.
 */
function renderAndCapture(element: React.ReactElement): string {
  const view = render(withMessages(element, "en"));
  const html = normaliseHtml(view.container.innerHTML);
  view.unmount();
  return html;
}

/**
 * Renders the student home page and returns its normalised HTML.
 * @returns The normalised home HTML.
 */
export async function renderStudentHomeHtml(): Promise<string> {
  const element = (await StudentHomePage()) as React.ReactElement;
  return renderAndCapture(element);
}

/**
 * Renders the games catalogue page and returns its normalised HTML.
 * @returns The normalised games HTML.
 */
export async function renderGamesHtml(): Promise<string> {
  const element = (await PrimaryStudentGamesPage({ params: Promise.resolve({ locale: "en" }) })) as React.ReactElement;
  return renderAndCapture(element);
}

/**
 * Resolves async server components in an element tree, because the client renderer
 * cannot render an async child component. A page like the lesson page renders its
 * async `LessonCard` inside `Scene`, so the harness awaits it before rendering.
 * @param node The React node.
 * @returns The node with async function components replaced by their output.
 */
async function resolveAsyncComponents(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) {
    return Promise.all(node.map((child) => resolveAsyncComponents(child)));
  }
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<{ children?: ReactNode }>;
  const type = element.type;
  if (typeof type === "function" && (type as { constructor?: { name?: string } }).constructor?.name === "AsyncFunction") {
    const resolved = await (type as (props: unknown) => Promise<ReactNode>)(element.props);
    return resolveAsyncComponents(resolved);
  }
  if (typeof element.props.children !== "undefined" && typeof element.props.children !== "function") {
    const children = await resolveAsyncComponents(element.props.children);
    return cloneElement(element as ReactElement<Record<string, unknown>>, undefined, children);
  }
  return node;
}

/**
 * Renders the lesson page of the fixture article, waits until base step 3 opens, and
 * returns the normalised HTML. It uses fake timers so the step-3 fetch and the timer
 * value stay deterministic.
 * @returns The normalised lesson HTML at base step 3.
 * @throws When base step 3 does not open.
 */
export async function renderLessonStep3Html(): Promise<string> {
  const page = await LessonPage({
    params: Promise.resolve({ locale: "en", id: LESSON_ARTICLE_ID }),
    searchParams: Promise.resolve({ type: "article" }),
  });
  const element = (await resolveAsyncComponents(page)) as ReactElement;
  vi.useFakeTimers();
  try {
    const view = render(withMessages(element, "en"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    const bar = view.container.querySelector('[role="progressbar"][aria-valuenow="3"]');
    if (!bar) {
      view.unmount();
      throw new Error("lesson baseline did not open base step 3");
    }
    const html = normaliseHtml(view.container.innerHTML);
    view.unmount();
    return html;
  } finally {
    vi.useRealTimers();
  }
}
