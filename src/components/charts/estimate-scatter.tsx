"use client";

import * as React from "react";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EstimateAccuracyRow } from "@/server/reports";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

export type EstimateScatterProps = Readonly<{
  rows: readonly EstimateAccuracyRow[];
  height?: number;
}>;

export function EstimateScatter(props: EstimateScatterProps): React.ReactElement {
  const h = props.height ?? 280;
  const t = useChartTokens();
  const data = props.rows.map((r) => ({
    x: new Date(r.estimatedEndDate).getTime(),
    y: r.deltaDays,
    title: r.title,
    taskId: r.taskId,
  }));

  if (props.rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No data to plot.
      </p>
    );
  }

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
          <XAxis
            type="number"
            dataKey="x"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(ts: number) =>
              new Intl.DateTimeFormat(undefined, {
                month: "short",
                day: "numeric",
              }).format(new Date(ts))
            }
            tick={{ fill: t.muted, fontSize: 10 }}
            name="Estimated end"
          />
          <YAxis
            dataKey="y"
            tick={{ fill: t.muted }}
            name="Delta days"
          />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            labelFormatter={(_, payload) => {
              const first = payload?.[0];
              const raw =
                first &&
                typeof first === "object" &&
                "payload" in first &&
                first.payload &&
                typeof first.payload === "object" &&
                "title" in first.payload &&
                typeof first.payload.title === "string"
                  ? first.payload.title
                  : "";
              return raw;
            }}
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              color: "var(--foreground)",
            }}
          />
          <Scatter data={data} fill={t.primary} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
