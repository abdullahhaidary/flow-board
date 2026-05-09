"use client";

import * as React from "react";
import { differenceInCalendarDays, format, startOfDay } from "date-fns";
import { cn } from "@/lib/utils";
import type { GanttTimeline } from "@/server/reports";

export type GanttTimelineProps = Readonly<{
  data: GanttTimeline;
  height?: number;
}>;

function statusClass(status: "TODO" | "IN_PROGRESS" | "DONE"): string {
  if (status === "DONE") return "bg-primary/70";
  if (status === "IN_PROGRESS") return "bg-primary";
  return "bg-muted-foreground/70";
}

export function GanttTimeline(props: GanttTimelineProps): React.ReactElement {
  const h = props.height ?? 340;
  const windowStart = startOfDay(new Date(props.data.windowStart));
  const windowEnd = startOfDay(new Date(props.data.windowEnd));
  const totalDays = Math.max(1, differenceInCalendarDays(windowEnd, windowStart) + 1);

  if (props.data.tasks.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Not enough dated tasks to render a timeline.
      </p>
    );
  }

  return (
    <div className="space-y-3 overflow-x-auto" style={{ minHeight: h }}>
      <div className="min-w-[780px] space-y-2">
        <div className="grid grid-cols-[220px_1fr] gap-3 text-xs text-muted-foreground">
          <div>Task</div>
          <div className="flex items-center justify-between">
            <span>{format(windowStart, "MMM d")}</span>
            <span>{format(windowEnd, "MMM d")}</span>
          </div>
        </div>
        {props.data.tasks.map((task) => {
          const start = startOfDay(new Date(task.start_date));
          const end = startOfDay(new Date(task.end_date));
          const startOffset = Math.max(0, differenceInCalendarDays(start, windowStart));
          const duration = Math.max(1, differenceInCalendarDays(end, start) + 1);
          const leftPct = (startOffset / totalDays) * 100;
          const widthPct = (duration / totalDays) * 100;

          return (
            <div
              key={task.id}
              className="grid grid-cols-[220px_1fr] items-center gap-3"
            >
              <div className="truncate text-sm" title={task.text}>
                {task.text}
              </div>
              <div className="relative h-8 rounded-md border border-border bg-muted/20">
                <div
                  className={cn(
                    "absolute top-1/2 h-4 -translate-y-1/2 rounded-md",
                    statusClass(task.status),
                  )}
                  style={{
                    left: `${Math.min(100, leftPct)}%`,
                    width: `${Math.max(1, Math.min(100 - leftPct, widthPct))}%`,
                  }}
                  title={`${format(start, "PP")} - ${format(end, "PP")}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
