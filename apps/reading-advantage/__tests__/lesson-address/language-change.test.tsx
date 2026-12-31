import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LocaleSwitcher } from "@/components/switchers/locale-switcher";
import { PRINTED_LESSON_CASES } from "../../test-support/printed-lesson-ids";

const mockReplace = jest.fn();
let mockPath = "/level";

jest.mock("@/locales/client", () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ replace: mockReplace }),
  useCurrentLocale: () => "th",
  useScopedI18n: () => (key: string) => key,
}));
jest.mock("@/components/ui/dropdown-menu", () => {
  const Box = ({ children }: { children: ReactNode }) => <div>{children}</div>;
  return {
    DropdownMenu: Box,
    DropdownMenuTrigger: Box,
    DropdownMenuContent: Box,
    DropdownMenuItem: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
      <div onClick={onClick}>{children}</div>
    ),
  };
});
jest.mock("@reading-advantage/db/legacy-ids", () => {
  throw new Error("server only");
});

const id = PRINTED_LESSON_CASES[0][2];

function choose(path: string, redirect?: string): void {
  mockPath = path;
  const query = redirect === undefined ? "" : `?${new URLSearchParams({ redirect })}`;
  window.history.replaceState(null, "", `/th${path}${query}`);
  render(<LocaleSwitcher />);
  fireEvent.click(screen.getByText("vi"));
}

beforeEach(() => mockReplace.mockClear());

describe.each(["/role-selection", "/level"])("changing the language on %s", (path) => {
  test.each(["read", "lesson"])("keeps the %s address in the new language", (kind) => {
    choose(path, `/th/student/${kind}/${id}`);

    const redirect = `/vi/student/${kind}/${id}`;
    expect(mockReplace).toHaveBeenCalledWith(`${path}?${new URLSearchParams({ redirect })}`, { locale: "vi" });
  });

  test.each([undefined, "//other.example", "https://other.example", "/th/teacher/my-classes",
    "/xx/student/read/id", "/th/student/read/id?next=x"])("follows no other address: %s", (redirect) => {
    choose(path, redirect);

    expect(mockReplace).toHaveBeenCalledWith(path, { locale: "vi" });
  });
});
