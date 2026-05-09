"use client";

import * as React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BurndownPoint } from "@/server/reports";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type BurndownLineProps = Readonly<{
  points: readonly BurndownPoint[];
  height?: number;
}>;

export function BurndownLine(props: BurndownLineProps): React.ReactElement {
  const h = props.height ?? 260;
  const t = useChartTokens();

  const data = props.points.map((p) => ({
    date: p.date,
    openCount: p.openCount,
  }));

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[200px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
          <XAxis dataKey="date" tick={{ fill: t.muted, fontSize: 10 }} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tick={{ fill: t.muted }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              color: "var(--foreground)",
            }}
          />
          <Line
            type="monotone"
            dataKey="openCount"
            stroke={t.primary}
            strokeWidth={2}
            dot={false}
            name="Open tasks"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
