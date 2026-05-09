"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GroupBreakdownRow } from "@/server/reports";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type GroupStackedBarProps = Readonly<{
  rows: readonly GroupBreakdownRow[];
  height?: number;
}>;

export function GroupStackedBar(props: GroupStackedBarProps): React.ReactElement {
  const h = props.height ?? 320;
  const t = useChartTokens();

  const chartData = props.rows.map((r) => ({
    name:
      r.name.length > 18 ? `${r.name.slice(0, 16)}…` : r.name,
    fullName: r.name,
    TODO: r.counts.TODO,
    IN_PROGRESS: r.counts.IN_PROGRESS,
    DONE: r.counts.DONE,
  }));

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 8, right: 8, bottom: 24, left: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
          <XAxis dataKey="name" tick={{ fill: t.muted }} interval={0} angle={-25} textAnchor="end" height={70} />
          <YAxis allowDecimals={false} tick={{ fill: t.muted }} />
          <Tooltip
            labelFormatter={(_, payload) => {
              const row = payload?.[0]?.payload as { fullName?: string } | undefined;
              return row?.fullName ?? "";
            }}
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              color: "var(--foreground)",
            }}
          />
          <Legend />
          <Bar dataKey="TODO" stackId="a" fill={t.muted} name="To do" />
          <Bar dataKey="IN_PROGRESS" stackId="a" fill={t.primary} name="In progress" />
          <Bar dataKey="DONE" stackId="a" fill={t.success} name="Done" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
