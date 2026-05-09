"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AssigneeWorkloadRow } from "@/server/reports";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type AssigneeWorkloadBarProps = Readonly<{
  rows: readonly AssigneeWorkloadRow[];
  height?: number;
}>;

export function AssigneeWorkloadBar(
  props: AssigneeWorkloadBarProps,
): React.ReactElement {
  const h = props.height ?? 300;
  const t = useChartTokens();

  const chartData = props.rows.map((r) => ({
    name: r.name.length > 14 ? `${r.name.slice(0, 12)}…` : r.name,
    fullName: r.name,
    open: r.open,
  }));

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          layout="vertical"
          data={chartData}
          margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fill: t.muted }} />
          <YAxis
            type="category"
            dataKey="name"
            width={88}
            tick={{ fill: t.muted, fontSize: 11 }}
          />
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
          <Bar dataKey="open" fill={t.primary} radius={[0, 4, 4, 0]} name="Open tasks" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
