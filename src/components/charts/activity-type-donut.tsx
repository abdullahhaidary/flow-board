"use client";

import * as React from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  ACTIVITY_TYPE_KEYS,
  type ActivityTypeKey,
} from "@/lib/domain/activity-type";
import { useChartTokens } from "@/components/charts/use-chart-tokens";

const LABELS: Record<ActivityTypeKey, string> = {
  TASK_CREATED: "Task created",
  TASK_UPDATED: "Task updated",
  TASK_MOVED: "Task moved",
  TASK_DELETED: "Task deleted",
  COMMENT_ADDED: "Comment",
  PROJECT_CREATED: "Project created",
  PROJECT_UPDATED: "Project updated",
  PROJECT_DELETED: "Project deleted",
  WORKSPACE_MEMBER_ADDED: "Member added",
  TAG_CREATED: "Tag created",
  GROUP_CREATED: "Group created",
  GROUP_UPDATED: "Group updated",
  GROUP_DELETED: "Group deleted",
};

export type ActivityTypeDonutProps = Readonly<{
  counts: Record<ActivityTypeKey, number>;
  height?: number;
}>;

export function ActivityTypeDonut(
  props: ActivityTypeDonutProps,
): React.ReactElement {
  const h = props.height ?? 200;
  const t = useChartTokens();

  const chartData = React.useMemo(() => {
    const entries = ACTIVITY_TYPE_KEYS.map((key) => ({
      type: key,
      name: LABELS[key],
      value: props.counts[key] ?? 0,
    }));
    return entries.filter((e) => e.value > 0);
  }, [props.counts]);

  const palette = React.useMemo(
    () => [t.primary, t.muted, t.success, t.warn, t.danger, t.grid],
    [t],
  );

  if (chartData.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No activity types recorded.
      </p>
    );
  }

  return (
    <div style={{ width: "100%", height: h }} className="min-h-[180px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={45}
            outerRadius={70}
            paddingAngle={1}
          >
            {chartData.map((_, index) => (
              <Cell
                key={chartData[index]!.type}
                fill={palette[index % palette.length] ?? t.primary}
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
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
