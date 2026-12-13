"use client";

import React from "react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface XpVelocityChartProps {
  /** One point for each velocity period (7 day, 30 day, trend). */
  data: { period: string; value: number; label: string }[];
  /** Text shown after the value in the tooltip. */
  unitLabel: string;
}

/**
 * Renders the XP velocity line chart. The widget loads this module lazily so `recharts` stays out of the dashboard bundle.
 * @param props The chart points and the tooltip unit text.
 * @returns A responsive line chart with a fixed height of 200 px.
 */
export default function XpVelocityChart({
  data,
  unitLabel,
}: XpVelocityChartProps) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data}>
        <XAxis
          dataKey="label"
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => `${value.toFixed(0)}`}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              return (
                <div className="rounded-lg border bg-background p-2 shadow-sm">
                  <div className="grid gap-2">
                    <div className="flex flex-col">
                      <span className="text-[0.70rem] uppercase text-muted-foreground">
                        {payload[0].payload.period}
                      </span>
                      <span className="font-bold text-muted-foreground">
                        {payload[0].value} {unitLabel}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }
            return null;
          }}
        />
        <Line
          type="monotone"
          dataKey="value"
          strokeWidth={2}
          activeDot={{
            r: 6,
            style: { fill: "hsl(var(--primary))" },
          }}
          style={{
            stroke: "hsl(var(--primary))",
          }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
