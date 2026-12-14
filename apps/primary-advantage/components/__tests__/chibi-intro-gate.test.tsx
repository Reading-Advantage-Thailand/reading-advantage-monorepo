// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { markIntroSeen } from "@reading-advantage/ui";
import { ChibiIntroGate } from "../student/chibi-intro-gate";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@reading-advantage/ui/client", () => ({ ChibiIntro: () => <div>Intro</div> }));

it.each([false, true])("checks the launch marker: %s", (seen) => {
  localStorage.clear();
  if (seen) markIntroSeen(localStorage, "chibi-quest-intro-seen-v1");
  render(<ChibiIntroGate />);
  expect(Boolean(screen.queryByText("Intro"))).toBe(!seen);
});
