import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PRINTED_LESSON_CASES } from "../../test-support/printed-lesson-ids";
import { UserSignInForm } from "@/components/user-signin-form";

const mockLogin = jest.fn();
const mockPush = jest.fn();
const mockHomePush = jest.fn();

jest.mock("@reading-advantage/auth-client", () => ({
  useAuth: () => ({ login: mockLogin, isLoading: false }),
}));
jest.mock("@/locales/client", () => ({ useI18n: () => (key: string) => key }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: jest.fn() }),
}));
jest.mock("@/i18n/routing", () => ({
  Link: "a",
  useRouter: () => ({ push: mockHomePush, refresh: jest.fn() }),
}));

async function signIn(query: string): Promise<void> {
  window.history.replaceState(null, "", `/th/auth/signin${query}`);
  render(<UserSignInForm />);
  fireEvent.change(screen.getByLabelText("pages.signInForm.usernameLabel"), { target: { value: "student" } });
  fireEvent.change(screen.getByLabelText("pages.signInForm.passwordLabel"), { target: { value: "secret" } });
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(mockLogin).toHaveBeenCalled());
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLogin.mockResolvedValue(undefined);
});

describe("sign-in returns to the lesson", () => {
  test.each(PRINTED_LESSON_CASES)("%s %s", async (locale, _older, current) => {
    const lesson = `/${locale}/student/read/${current}`;

    await signIn(`?${new URLSearchParams({ redirect: lesson })}`);

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(lesson));
    expect(mockHomePush).not.toHaveBeenCalled();
  });

  test.each([
    "",
    "?redirect=https%3A%2F%2Fevil.example",
    "?redirect=%2F%2Fevil.example",
    "?redirect=%2F%5Cevil.example",
  ])("goes to the start page for %j", async (query) => {
    await signIn(query);

    await waitFor(() => expect(mockHomePush).toHaveBeenCalledWith("/"));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
