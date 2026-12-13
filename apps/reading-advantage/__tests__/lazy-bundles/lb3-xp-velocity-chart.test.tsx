/**
 * LB-3 render contract for the existing XP velocity widget and its lazy chart.
 */
import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import type { VelocityMetrics } from "@/server/services/metrics/velocity-service";

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
}));

jest.mock("../../components/dashboard/student-xp-velocity-chart", () => ({
  __esModule: true,
  default: ({ data, unitLabel }: { data: { period: string; value: number; label: string }[]; unitLabel: string }) => (
    <div data-testid="xp-chart-stub">{`${unitLabel}|${data.map((point) => `${point.period}:${point.value}:${point.label}`).join(",")}`}</div>
  ),
}), { virtual: true });

const DATA: VelocityMetrics = {
  userId: "student-1",
  email: "student@example.test",
  displayName: "Student",
  schoolId: null,
  currentXp: 120,
  currentLevel: 2,
  cefrLevel: "A1",
  xpLast7d: 14,
  activeDays7d: 4,
  xpPerActiveDay7d: 3.5,
  xpPerCalendarDay7d: 2,
  xpLast30d: 60,
  activeDays30d: 12,
  xpPerActiveDay30d: 5,
  xpPerCalendarDay30d: 2.5,
  emaVelocity: 2.25,
  stdDev: 0.5,
  xpToNextLevel: 30,
  nextLevelXp: 150,
  etaDays: 12,
  etaDate: "2026-12-26",
  etaConfidenceLow: 10,
  etaConfidenceHigh: 14,
  lastActivityAt: null,
  isLowSignal: false,
  confidenceBand: "high",
};

type Widget = ComponentType<{
  data: VelocityMetrics | null;
  loading?: boolean;
  onRefresh?: () => void;
}>;

describe("XPVelocityWidget with real next/dynamic", () => {
  let XPVelocityWidget: Widget;
  let loadError: unknown = null;

  beforeAll(async () => {
    try {
      const path = "@/components/dashboard/student-xp-velocity";
      XPVelocityWidget = (await import(path)).XPVelocityWidget as Widget;
    } catch (error) {
      loadError = error;
    }
  });

  it("keeps the empty widget output when no data is available", () => {
    if (loadError) throw loadError;
    render(<XPVelocityWidget data={null} />);
    expect(screen.getByText("emptyMessage")).toBeInTheDocument();
    expect(screen.queryByTestId("xp-chart-fallback")).not.toBeInTheDocument();
    expect(screen.queryByTestId("xp-chart-stub")).not.toBeInTheDocument();
  });

  it("keeps the widget loading output while metrics load", () => {
    if (loadError) throw loadError;
    const { container } = render(<XPVelocityWidget data={null} loading />);
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
    expect(screen.queryByTestId("xp-chart-fallback")).not.toBeInTheDocument();
    expect(screen.queryByTestId("xp-chart-stub")).not.toBeInTheDocument();
  });

  it("shows the fixed-height chart fallback before the chart stub", async () => {
    if (loadError) throw loadError;
    const { container } = render(<XPVelocityWidget data={DATA} />);
    const fallback = screen.getByTestId("xp-chart-fallback");
    expect(fallback).toHaveStyle({ height: "200px" });
    expect(fallback.querySelector(".animate-pulse")).not.toBeNull();
    expect(screen.queryByTestId("xp-chart-stub")).not.toBeInTheDocument();

    expect(await screen.findByTestId("xp-chart-stub")).toHaveTextContent(
      "units.xpPerDay|period.7d:2:label.7dAvg,period.30d:2.5:label.30dAvg,period.ema:2.25:label.trend",
    );
    expect(container.querySelector('[data-testid="xp-chart-fallback"]')).toBeNull();
  });
});
