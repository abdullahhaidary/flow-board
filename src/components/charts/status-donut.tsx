"use client";

import * as React from "react";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { StatusBreakdown } from "@/server/reports";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type StatusDonutProps = Readonly<{
  data: StatusBreakdown;
  height?: number;
}>;

export function StatusDonut(props: StatusDonutProps): React.ReactElement {
  const h = props.height ?? 280;
  const t = useChartTokens();

  const chartData = React.useMemo(
    () =>
      [
        { key: "TODO" as const, name: "To do", value: props.data.TODO },
        {
          key: "IN_PROGRESS" as const,
          name: "In progress",
          value: props.data.IN_PROGRESS,
        },
        { key: "DONE" as const, name: "Done", value: props.data.DONE },
      ].filter((row) => row.value > 0),
    [props.data],
  );

  const colors = React.useMemo(
    () => [t.muted, t.primary, t.success],
    [t.muted, t.primary, t.success],
  );

  if (chartData.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No tasks in this project yet.
      </p>
    );
  }

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[200px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={90}
            paddingAngle={2}
          >
            {chartData.map((entry, index) => (
              <Cell
                key={entry.key}
                fill={colors[index % colors.length] ?? t.primary}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              color: "var(--foreground)",
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
