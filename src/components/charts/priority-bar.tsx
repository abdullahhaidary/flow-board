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
import {
  TASK_PRIORITY_KEYS,
  type TaskPriorityKey,
} from "@/lib/domain/task-priority";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type PriorityBarProps = Readonly<{
  data: Record<TaskPriorityKey, number>;
  height?: number;
}>;

const LABELS: Record<TaskPriorityKey, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export function PriorityBar(props: PriorityBarProps): React.ReactElement {
  const h = props.height ?? 260;
  const t = useChartTokens();

  const chartData = TASK_PRIORITY_KEYS.map((p) => ({
    name: LABELS[p],
    count: props.data[p],
  }));

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[200px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
          <XAxis dataKey="name" tick={{ fill: t.muted }} />
          <YAxis allowDecimals={false} tick={{ fill: t.muted }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              color: "var(--foreground)",
            }}
          />
          <Bar dataKey="count" fill={t.primary} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
