import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RolePage from "@/app/[locale]/role-selection/page";
import LevelPage from "@/app/[locale]/(student)/level/page";
import { getCurrentUser } from "@/lib/session";
import { PRINTED_LESSON_CASES } from "../../test-support/printed-lesson-ids";

const mockPush = jest.fn();
const mockFetch = jest.fn();
const originalFetch = global.fetch;
const originalScroll = HTMLElement.prototype.scrollIntoView;

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: jest.fn() }),
}));
jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "th",
}));
jest.mock("@/components/ui/use-toast", () => ({ toast: jest.fn() }));
jest.mock("@/components/ui/scroll-area", () => ({ ScrollArea: "div" }));
jest.mock("react-confetti", () => () => null);

beforeEach(() => {
  mockPush.mockClear();
  global.fetch = mockFetch.mockReset();
  HTMLElement.prototype.scrollIntoView = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  HTMLElement.prototype.scrollIntoView = originalScroll;
});

const lesson = `/th/student/lesson/${PRINTED_LESSON_CASES[0][2]}`;

describe.each([lesson, undefined])("student setup with redirect %s", (redirect) => {
  const props = { searchParams: Promise.resolve({ redirect }) };
  const level = redirect ? `/th/level?${new URLSearchParams({ redirect })}` : "/level";
  const destination = redirect ?? "/student/read";

  test("choosing Student opens the level test", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ id: "new", role: "USER" });
    mockFetch.mockResolvedValueOnce({ ok: true });
    render(await RolePage(props));
    fireEvent.click(screen.getByText("Student"));
    fireEvent.click(screen.getByRole("button", { name: "Update role to STUDENT" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(level));
  });

  test("a saved student role returns through session sync", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ role: "STUDENT" });
    const page = await RolePage(props);
    expect(page.props.children.props.destination).toBe(destination);
  });

  test("continuing after placement opens the student destination", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ role: "STUDENT" });
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ text: "Ready?" }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ text: "Finished", assessment: { level: "A1" } }),
      })
      .mockResolvedValueOnce({
        status: 200,
        json: async () => ({ placement: { systemXp: 100, raLevel: 2 } }),
      });
    render(await LevelPage(props));
    await screen.findByText("Ready?");
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "Yes" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "getStartedButton" }));
    expect(mockPush).toHaveBeenCalledWith(destination);
  });
});
