// @vitest-environment jsdom
/** FR-2: the multiple choice result label shows the server-returned xpDelta, not a local double count. */
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { finishQuizMock, retakeQuizMock, getFeedbackMock, toastMock, refreshMock } = vi.hoisted(() => ({
  finishQuizMock: vi.fn(),
  retakeQuizMock: vi.fn(),
  getFeedbackMock: vi.fn(),
  toastMock: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
  refreshMock: vi.fn(),
}));

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("@reading-advantage/auth-client", () => ({
  useAuth: () => ({ user: { id: "student-1" }, refresh: refreshMock }),
  useSession: () => ({ user: { id: "student-1", level: 1 } }),
}));
vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/actions/question", () => ({
  getFeedback: getFeedbackMock,
  finishQuiz: finishQuizMock,
  retakeQuiz: retakeQuizMock,
}));
vi.mock("@/components/icons", () => ({ Icons: { spinner: () => null } }));

import { StudentViewProvider } from "@/components/student/student-view-provider";
import MCQContent from "../mc-question-content";

const QUESTIONS = Array.from({ length: 5 }, (_, i) => ({
  id: `q${i + 1}`,
  question: `Question ${i + 1}`,
  answer: "Right",
  options: ["Right", `Wrong ${i + 1}`],
  textualEvidence: "e",
}));

const ARTICLE = { id: "a1", multipleChoiceQuestions: QUESTIONS };

/**
 * Renders the lesson multiple-choice flow in the given student view mode.
 * @param mode The student view mode.
 */
function renderLesson(mode: "student" | "preview") {
  return render(
    <StudentViewProvider mode={mode}>
      <MCQContent mode="lesson" article={ARTICLE as never} />
    </StudentViewProvider>,
  );
}

/** Answers all five questions correctly and presses the finish button. */
async function answerAllFiveAndFinish() {
  for (let i = 0; i < QUESTIONS.length; i++) {
    expect(await screen.findByText(`Question ${i + 1}`)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Right"));
    const nextLabel = i < QUESTIONS.length - 1 ? "actions.nextQuestion" : "actions.finishQuiz";
    fireEvent.click(await screen.findByRole("button", { name: nextLabel }));
  }
}

/** Reads the XP number rendered beside the completed.xpEarned label. */
function xpLabelText() {
  const el = screen.getByText("completed.xpEarned").previousElementSibling;
  return el?.textContent?.trim();
}

beforeEach(() => {
  vi.clearAllMocks();
  finishQuizMock.mockResolvedValue({ success: true, xpDelta: 5 });
  retakeQuizMock.mockResolvedValue({ success: true });
  refreshMock.mockResolvedValue(undefined);
});

describe("MCQ result XP label (FR-2)", () => {
  it("shows +5 for five correct answers when finishQuiz returns xpDelta 5", async () => {
    renderLesson("student");
    await answerAllFiveAndFinish();

    await screen.findByText("completed.xpEarned");
    expect(xpLabelText()).toBe("+5");
    expect(finishQuizMock).toHaveBeenCalledTimes(1);
  });

  it("shows +0 for five correct answers when finishQuiz returns xpDelta 0", async () => {
    finishQuizMock.mockResolvedValue({ success: true, xpDelta: 0 });
    renderLesson("student");
    await answerAllFiveAndFinish();

    await screen.findByText("completed.xpEarned");
    expect(xpLabelText()).toBe("+0");
  });

  it("sends no XP field and shows +0 when the finish response has no xpDelta", async () => {
    finishQuizMock.mockResolvedValue({ success: true });
    renderLesson("student");
    await answerAllFiveAndFinish();

    await screen.findByText("completed.xpEarned");
    expect(xpLabelText()).toBe("+0");
    expect(finishQuizMock).toHaveBeenCalledTimes(1);
    const payload = finishQuizMock.mock.calls[0][1] as Record<string, unknown>;
    expect(Object.keys(payload).filter((key) => /xp/i.test(key))).toEqual([]);
    expect(payload).not.toHaveProperty("xp");
    expect(payload).not.toHaveProperty("xpDelta");
    expect(payload).not.toHaveProperty("xpEarned");
  });

  it("shows +0 in preview mode and never calls finishQuiz", async () => {
    renderLesson("preview");
    await answerAllFiveAndFinish();

    await screen.findByText("completed.xpEarned");
    expect(xpLabelText()).toBe("+0");
    expect(finishQuizMock).not.toHaveBeenCalled();
  });

  it("shows +0 when finishQuiz returns the preview refusal", async () => {
    finishQuizMock.mockResolvedValue({ status: "preview" });
    renderLesson("student");
    await answerAllFiveAndFinish();

    await screen.findByText("completed.xpEarned");
    expect(xpLabelText()).toBe("+0");
    await waitFor(() => expect(finishQuizMock).toHaveBeenCalledTimes(1));
  });
});
