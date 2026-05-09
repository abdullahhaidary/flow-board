"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { VelocityPoint } from "@/server/reports";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type VelocityAreaProps = Readonly<{
  points: readonly VelocityPoint[];
  height?: number;
}>;

export function VelocityArea(props: VelocityAreaProps): React.ReactElement {
  const h = props.height ?? 260;
  const t = useChartTokens();

  const data = props.points.map((p) => ({
    weekStart: p.weekStart,
    completed: p.completed,
  }));

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[200px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <defs>
            <linearGradient id="velocityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={t.primary} stopOpacity={0.35} />
              <stop offset="95%" stopColor={t.primary} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
          <XAxis dataKey="weekStart" tick={{ fill: t.muted, fontSize: 10 }} />
          <YAxis allowDecimals={false} tick={{ fill: t.muted }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              color: "var(--foreground)",
            }}
          />
          <Area
            type="monotone"
            dataKey="completed"
            stroke={t.primary}
            fill="url(#velocityFill)"
            strokeWidth={2}
            name="Completed"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
