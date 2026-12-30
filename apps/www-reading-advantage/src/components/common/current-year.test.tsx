import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import CurrentYear from "./current-year";

describe("CurrentYear", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the build year in the saved page and shows the present year in the browser", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-02T12:00:00Z"));

    expect(renderToString(<CurrentYear built={2026} />)).toBe("2026");
    expect(render(<CurrentYear built={2026} />).container.textContent).toBe("2027");
  });
});
