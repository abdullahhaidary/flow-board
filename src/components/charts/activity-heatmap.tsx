"use client";

import * as React from "react";
import {
  addWeeks,
  eachDayOfInterval,
  endOfWeek,
  format,
  startOfDay,
  startOfWeek,
  subDays,
} from "date-fns";
import type { ActivityHeatmapDay } from "@/server/reports";
import { cn } from "@/lib/utils";

export type ActivityHeatmapProps = Readonly<{
  /** Daily counts; should cover the displayed window */
  days: readonly ActivityHeatmapDay[];
  weeks?: number;
  height?: number;
}>;

function bucket(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

export function ActivityHeatmap(props: ActivityHeatmapProps): React.ReactElement {
  const weeksCount = props.weeks ?? 12;
  const today = startOfDay(new Date());
  const windowStart = subDays(today, weeksCount * 7 - 1);
  const alignStart = startOfWeek(windowStart, { weekStartsOn: 1 });

  const countByDate = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const d of props.days) {
      m.set(d.date, d.count);
    }
    return m;
  }, [props.days]);

  const weeksGrid = React.useMemo(() => {
    const out: { date: string; count: number }[][] = [];
    for (let w = 0; w < weeksCount; w++) {
      const weekStart = addWeeks(alignStart, w);
      const days = eachDayOfInterval({
        start: weekStart,
        end: endOfWeek(weekStart, { weekStartsOn: 1 }),
      }).slice(0, 7);
      out.push(
        days.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          return { date: key, count: countByDate.get(key) ?? 0 };
        }),
      );
    }
    return out;
  }, [alignStart, countByDate, weeksCount]);

  const h = props.height ?? 140;

  const cellClass = (b: 0 | 1 | 2 | 3 | 4): string =>
    cn(
      "rounded-sm border border-border",
      b === 0 && "bg-muted/40",
      b === 1 && "bg-primary/20",
      b === 2 && "bg-primary/40",
      b === 3 && "bg-primary/65",
      b === 4 && "bg-primary",
    );

  const cells = weeksGrid.flatMap((week, wi) =>
    week.map((cell, ri) => (
      <div
        key={`${wi}-${ri}-${cell.date}`}
        className={cn(cellClass(bucket(cell.count)), "min-h-[10px] min-w-[10px]")}
        title={`${cell.date}: ${cell.count} activities`}
      />
    )),
  );

  return (
    <div className="space-y-2 overflow-x-auto">
      <div
        className="grid gap-1"
        style={{
          gridAutoFlow: "column",
          gridTemplateRows: `repeat(7, minmax(10px, 14px))`,
          gridTemplateColumns: `repeat(${weeksCount}, minmax(10px, 14px))`,
          height: h,
        }}
      >
        {cells}
      </div>
      <p className="text-xs text-muted-foreground">
        Last {weeksCount} weeks · darker cells mean more activity
      </p>
    </div>
  );
}
