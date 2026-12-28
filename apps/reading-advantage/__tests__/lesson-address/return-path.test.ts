import { safeReturnPath } from "@/lib/return-path";

describe("safeReturnPath", () => {
  test.each([
    "/th/student/read/ffa542e8-2af7-53b9-b2e1-02339f3f99c7",
    "/en/student/games/apk/cartridge?challengeId=a%20b",
    "/",
  ])("keeps the same-origin path %s", (value) => {
    expect(safeReturnPath(value)).toBe(value);
  });

  test.each([
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/..//evil.example",
    "/%2e%2e//evil.example",
    "javascript:alert(1)",
    "data:text/html,x",
    "th/student/read",
  ])("refuses %j", (value) => {
    expect(safeReturnPath(value)).toBeNull();
  });
});
