"use client";

import React from "react";
import { WidgetShell } from "./widget-shell";
import { KPICard } from "./kpi-card";
import { TrendingUp, Clock, Target, Activity } from "lucide-react";
import { VelocityMetrics } from "@/server/services/metrics/velocity-service";
import dynamic from "next/dynamic";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useScopedI18n } from "@/locales/client";

const XpVelocityChart = dynamic(() => import("./student-xp-velocity-chart"), {
  ssr: false,
  loading: () => (
    <div data-testid="xp-chart-fallback" style={{ height: 200 }}>
      <Skeleton className="h-full w-full animate-pulse" />
    </div>
  ),
});

interface XPVelocityWidgetProps {
  data: VelocityMetrics | null;
  loading?: boolean;
  onRefresh?: () => void;
}

export function XPVelocityWidget({
  data,
  loading = false,
  onRefresh,
}: XPVelocityWidgetProps) {
  const t = useScopedI18n("pages.student.dashboard.xpVelocity");
  const chartData = React.useMemo(() => {
    if (!data) return [];
    return [
      {
        period: t("period.7d"),
        value: data.xpPerCalendarDay7d,
        label: t("label.7dAvg"),
      },
      {
        period: t("period.30d"),
        value: data.xpPerCalendarDay30d,
        label: t("label.30dAvg"),
      },
      {
        period: t("period.ema"),
        value: data.emaVelocity,
        label: t("label.trend"),
      },
    ];
  }, [data]);

  const getTrendDirection = (): "up" | "down" | "neutral" => {
    if (!data) return "neutral";
    if (data.xpPerCalendarDay7d > data.xpPerCalendarDay30d) return "up";
    if (data.xpPerCalendarDay7d < data.xpPerCalendarDay30d) return "down";
    return "neutral";
  };

  if (!data && !loading) {
    return (
      <WidgetShell
        title={t("title")}
        description={t("description")}
        icon={TrendingUp}
        isEmpty
        emptyMessage={t("emptyMessage")}
        onRefresh={onRefresh}
      >
        <div />
      </WidgetShell>
    );
  }

  return (
    <WidgetShell
      title={t("title")}
      description={t("overview")}
      icon={TrendingUp}
      loading={loading}
      onRefresh={onRefresh}
      telemetryId="student.xp_velocity"
    >
      <div className="space-y-4" role="region" aria-label={t("ariaLabel")}> 
        <div
          className="grid grid-cols-2 gap-4"
          role="group"
          aria-label={t("quickStats")}
        >
          <KPICard
            title={t("kpi.7dayAvg")}
            value={data?.xpPerCalendarDay7d?.toFixed(1) || "0"}
            description={t("kpi.xpPerDay")}
            icon={Activity}
            loading={loading}
            trend={{
              value: data?.xpPerCalendarDay7d || 0,
              direction: getTrendDirection(),
            }}
          />
          <KPICard
            title={t("kpi.activeDays")}
            value={data?.activeDays7d || 0}
            description={t("kpi.last7Days")}
            icon={Clock}
            loading={loading}
          />
        </div>

        <Card>
          <CardContent className="pt-6">
            <XpVelocityChart data={chartData} unitLabel={t("units.xpPerDay")} />
          </CardContent>
        </Card>

        {data?.isLowSignal && (
          <p className="text-xs text-muted-foreground">{t("tip")}</p>
        )}
      </div>
    </WidgetShell>
  );
}
