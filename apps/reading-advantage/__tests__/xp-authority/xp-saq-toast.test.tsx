/**
 * @jest-environment jsdom
 */
import { act, fireEvent, render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("next-intl", () => {
  const translate = (key: string) => key;
  return { useTranslations: () => translate, useLocale: () => "en" };
});

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string, vars?: Record<string, unknown>) =>
    vars ? `${key} ${JSON.stringify(vars)}` : key,
  useCurrentLocale: () => "en",
  usePathname: () => "/en/student/read",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("@/components/header", () => ({
  Header: () => null,
}));

const mockToast = jest.fn();
jest.mock("@/components/ui/use-toast", () => ({
  toast: (...args: unknown[]) => mockToast(...args),
  useToast: () => ({ toast: mockToast, dismiss: jest.fn(), toasts: [] }),
}));

import LessonSAQ from "@/components/lesson/practics/lesson-saq";
import en from "@/locales/en";
import th from "@/locales/th";
import cn from "@/locales/cn";
import tw from "@/locales/tw";
import vi from "@/locales/vi";

const fetchMock = jest.fn();

function installFetch() {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string, init?: { method?: string }) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const u = String(url);
    if (u.endsWith("/questions/sa")) {
      return { ok: true, status: 200, json: async () => ({ state: 1, result: { id: "saq1", question: "Why?" } }) };
    }
    if (u.includes("/rate")) {
      return { ok: true, status: 200, json: async () => ({ message: "ok", xpEarned: 10, duplicate: false, userXp: 110 }) };
    }
    if (method === "POST") {
      return { ok: true, status: 200, json: async () => ({ state: 1, answer: "because", suggested_answer: "Because reasons" }) };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  });
  global.fetch = fetchMock as unknown as typeof fetch;
}

type LessonPageStrings = {
  congratulationsXpEarned?: string;
  [key: string]: unknown;
};

function templateOf(locale: unknown): string {
  const root = locale as {
    pages?: { student?: { lessonPage?: LessonPageStrings } };
  };
  return root.pages?.student?.lessonPage?.congratulationsXpEarned ?? "";
}

beforeEach(() => {
  installFetch();
  mockToast.mockClear();
});

describe("D5 saq toast", () => {
  test.each([
    ["en", en],
    ["th", th],
    ["cn", cn],
    ["tw", tw],
    ["vi", vi],
  ])("the %s catalog keeps the rating placeholder", (_name, locale) => {
    expect(templateOf(locale)).toContain("{rating}");
  });

  test("the saq client passes the server XP under the rating placeholder", async () => {
    const onCompleteChange = jest.fn();
    render(
      <LessonSAQ
        userId="u1"
        articleId="a1"
        articleTitle="Title"
        articleLevel={1}
        onCompleteChange={onCompleteChange}
      />,
    );
    const box = await screen.findByPlaceholderText("answerPlaceholder");
    fireEvent.change(box, { target: { value: "because it is so" } });
    fireEvent.click(screen.getByRole("button", { name: "submitButton" }));
    const star = await screen.findByRole("radio", { name: "1 Star" });
    fireEvent.click(star);
    fireEvent.click(screen.getByRole("button", { name: "rateButton" }));
    await act(async () => {});
    expect(mockToast).toHaveBeenCalled();
    const descriptions = mockToast.mock.calls.map(
      ([arg]) => (arg as { description?: string }).description ?? "",
    );
    expect(descriptions.some((text) => text.includes('"rating":10'))).toBe(true);
  });
});
