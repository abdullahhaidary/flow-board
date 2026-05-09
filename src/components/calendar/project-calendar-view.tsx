"use client";

import * as React from "react";
import {
  eachDayOfInterval,
  format,
  startOfDay,
  subDays,
} from "date-fns";
import { ActivityHeatmap } from "@/components/charts/activity-heatmap";
import type { DueDensityMaps } from "@/server/reports";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MonthCalendar,
  type CalendarTaskDot,
} from "@/components/calendar/month-calendar";

export type ProjectCalendarViewProps = Readonly<{
  tasksByDay: Readonly<Record<string, readonly CalendarTaskDot[]>>;
  density: DueDensityMaps;
}>;

export function ProjectCalendarView(
  props: ProjectCalendarViewProps,
): React.ReactElement {
  const [useEstimate, setUseEstimate] = React.useState(false);

  const counts = useEstimate
    ? props.density.estimateByDay
    : props.density.dueByDay;

  const heatmapDays = React.useMemo(() => {
    const today = startOfDay(new Date());
    const start = subDays(today, 12 * 7 - 1);
    return eachDayOfInterval({ start, end: today }).map((d) => {
      const key = format(d, "yyyy-MM-dd");
      return { date: key, count: counts[key] ?? 0 };
    });
  }, [counts]);

  return (
    <Tabs defaultValue="month" className="w-full">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <TabsList>
          <TabsTrigger value="month">Month</TabsTrigger>
          <TabsTrigger value="heatmap">Heatmap</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="month">
        <MonthCalendar tasksByDay={props.tasksByDay} />
      </TabsContent>
      <TabsContent value="heatmap" className="space-y-4">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-4">
          <Checkbox
            id="estimated-end"
            checked={useEstimate}
            onCheckedChange={(v) => setUseEstimate(v === true)}
          />
          <Label htmlFor="estimated-end" className="cursor-pointer text-sm font-normal">
            Use estimated end dates instead of due dates
          </Label>
        </div>
        <ActivityHeatmap days={heatmapDays} weeks={12} />
      </TabsContent>
    </Tabs>
  );
}
