/**
 * @jest-environment jsdom
 */
import { act, fireEvent, render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), refresh: mockRefresh }),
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
const mockRefresh = jest.fn();
jest.mock("@/components/ui/use-toast", () => ({
  toast: (...args: unknown[]) => mockToast(...args),
  useToast: () => ({ toast: mockToast, dismiss: jest.fn(), toasts: [] }),
}));

import LAQuestionCard from "@/components/questions/laq-question-card";
import LessonSAQ from "@/components/lesson/practics/lesson-saq";
import { LicenseType } from "@/lib/enums";

const fetchMock = jest.fn();
let getxpStatus = 200;
let rateStatus = 200;

function installFetch() {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string, init?: { method?: string; body?: string }) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const u = String(url);
    if (u.endsWith("/questions/laq") || u.endsWith("/question/laq")) {
      return { ok: true, status: 200, json: async () => ({ state: 1, result: { id: "laq1", question: "Discuss." } }) };
    }
    if (u.includes("/feedback")) {
      return {
        ok: true, status: 200,
        json: async () => ({ state: 1, result: { detailedFeedback: { vocabularyUse: { areasForImprovement: "a", examples: "b", strengths: "c", suggestions: "d" } }, sumScores: 0, nextSteps: [], exampleRevisions: "", overallImpression: "", scores: {} } }),
      };
    }
    if (u.includes("/getxp")) {
      if (getxpStatus !== 200) {
        return { ok: false, status: getxpStatus, json: async () => ({ message: "error" }) };
      }
      return { ok: true, status: 200, json: async () => ({ xpEarned: 5, userXp: 105 }) };
    }
    if (u.endsWith("/questions/sa")) {
      return { ok: true, status: 200, json: async () => ({ state: 1, result: { id: "saq1", question: "Why?" } }) };
    }
    if (u.includes("/rate")) {
      if (rateStatus !== 200) {
        return { ok: false, status: rateStatus, json: async () => ({ message: "error" }) };
      }
      return { ok: true, status: 200, json: async () => ({ message: "ok", xpEarned: 10, duplicate: false, userXp: 110 }) };
    }
    if (method === "POST" && u.includes("/sa/")) {
      return { ok: true, status: 200, json: async () => ({ state: 1, answer: "because", suggested_answer: "Because reasons" }) };
    }
    if (method === "POST" && u.includes("/laq/")) {
      return {
        ok: true, status: 200,
        json: async () => ({ state: 2, answer: "my answer is long enough to pass validation", result: { detailedFeedback: {}, nextSteps: [], exampleRevisions: "", overallImpression: "", scores: {} }, sumScores: 8 }),
      };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  });
  global.fetch = fetchMock as unknown as typeof fetch;
}

function postedBodies(suffix: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([url, init]) => String(url).includes(suffix) && (init?.method ?? "GET").toUpperCase() === "POST")
    .map(([, init]) => JSON.parse((init as { body: string }).body as string));
}

beforeEach(() => {
  installFetch();
  mockToast.mockClear();
  mockRefresh.mockClear();
  getxpStatus = 200;
  rateStatus = 200;
});

describe("C9 rating clients", () => {
  test("laq-question-card sends a rating integer 1 to 5", async () => {
    render(
      <LAQuestionCard
        userId="u1"
        userLevel={0}
        articleId="a1"
        articleTitle="Title"
        articleLevel={1}
        userLicenseLevel={LicenseType.ENTERPRISE}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "practiceButton" }));
    const box = await screen.findByPlaceholderText("Type your answer here...");
    fireEvent.change(box, { target: { value: "my answer is long enough to pass validation" } });
    fireEvent.click(screen.getByRole("button", { name: "feedbackButton" }));
    await screen.findByText("feedbackModal.feedbackwritting");
    fireEvent.click(screen.getByRole("button", { name: "submitButton", hidden: true }));
    await screen.findByText("feedbackModal.finalfeedback");
    const getXpButtons = await screen.findAllByRole("button", { name: "feedbackModal.getXP" });
    const getXp = getXpButtons[getXpButtons.length - 1];
    fireEvent.click(getXp);
    await act(async () => {});
    const bodies = postedBodies("/getxp") as Array<{ rating: number }>;
    expect(bodies.length).toBe(1);
    expect(bodies[0].rating).toBeGreaterThanOrEqual(1);
    expect(bodies[0].rating).toBeLessThanOrEqual(5);
  });

  test("laq-question-card does not mark completion after a failed response", async () => {
    getxpStatus = 500;
    render(
      <LAQuestionCard
        userId="u1"
        userLevel={0}
        articleId="a1"
        articleTitle="Title"
        articleLevel={1}
        userLicenseLevel={LicenseType.ENTERPRISE}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "practiceButton" }));
    const box = await screen.findByPlaceholderText("Type your answer here...");
    fireEvent.change(box, { target: { value: "my answer is long enough to pass validation" } });
    fireEvent.click(screen.getByRole("button", { name: "feedbackButton" }));
    await screen.findByText("feedbackModal.feedbackwritting");
    fireEvent.click(screen.getByRole("button", { name: "submitButton", hidden: true }));
    await screen.findByText("feedbackModal.finalfeedback");
    const getXpButtons = await screen.findAllByRole("button", { name: "feedbackModal.getXP" });
    const getXp = getXpButtons[getXpButtons.length - 1];
    fireEvent.click(getXp);
    await act(async () => {});
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  test("saq client displays the returned XP, not the local rating", async () => {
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
    fireEvent.change(box, { target: { value: "because" } });
    fireEvent.click(screen.getByRole("button", { name: "submitButton" }));
    const star = await screen.findByRole("radio", { name: "1 Star" });
    fireEvent.click(star);
    fireEvent.click(screen.getByRole("button", { name: "rateButton" }));
    await act(async () => {});
    expect(mockToast).toHaveBeenCalled();
    const descriptions = mockToast.mock.calls.map(
      ([arg]) => (arg as { description?: string }).description ?? "",
    );
    expect(descriptions.some((text) => text.includes("10"))).toBe(true);
  });

  test("saq client does not mark completion after a failed rating response", async () => {
    rateStatus = 500;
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
    fireEvent.change(box, { target: { value: "because" } });
    fireEvent.click(screen.getByRole("button", { name: "submitButton" }));
    const star = await screen.findByRole("radio", { name: "1 Star" });
    fireEvent.click(star);
    fireEvent.click(screen.getByRole("button", { name: "rateButton" }));
    await act(async () => {});
    expect(onCompleteChange).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
