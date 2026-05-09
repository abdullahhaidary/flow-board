"use client";

import * as React from "react";
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type ConditionScoreGaugeProps = Readonly<{
  /** 0–100 condition score */
  score: number;
  height?: number;
}>;

export function OverdueGauge(props: ConditionScoreGaugeProps): React.ReactElement {
  const h = props.height ?? 220;
  const t = useChartTokens();
  const clamped = Math.max(0, Math.min(100, props.score));

  const data = React.useMemo(
    () => [{ name: "score", value: clamped, fill: t.primary }],
    [clamped, t.primary],
  );

  return (
    <div className="relative" style={{ width: "100%", height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          innerRadius="55%"
          outerRadius="100%"
          data={data}
          startAngle={90}
          endAngle={-270}
        >
          <PolarAngleAxis
            type="number"
            domain={[0, 100]}
            angleAxisId={0}
            tick={false}
          />
          <RadialBar
            background={{ fill: t.grid }}
            dataKey="value"
            cornerRadius={6}
            fill={t.primary}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold tabular-nums">{clamped}</span>
        <span className="text-xs text-muted-foreground">Condition</span>
      </div>
    </div>
  );
}
