"use client";

import * as React from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { taskProfileHref } from "@/lib/task-profile-href";
import { cn } from "@/lib/utils";

export type CalendarTaskDot = Readonly<{
  id: string;
  title: string;
  projectId: string;
}>;

export function MonthCalendar(props: {
  readonly tasksByDay: Readonly<
    Record<string, readonly CalendarTaskDot[]>
  >;
}) {
  const [cursor, setCursor] = React.useState(() => startOfMonth(new Date()));

  const gridStart = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{format(cursor, "MMMM yyyy")}</h2>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setCursor((d) => addMonths(d, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setCursor((d) => addMonths(d, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px rounded-lg bg-border text-center text-xs font-medium text-muted-foreground">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="bg-muted/50 py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border">
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const dots = props.tasksByDay[key] ?? [];
          const muted = !isSameMonth(day, cursor);
          return (
            <div
              key={key}
              className={cn(
                "min-h-[100px] bg-card p-2 text-left text-sm",
                muted && "bg-muted/30 text-muted-foreground",
                isToday(day) && "ring-1 ring-primary ring-inset",
              )}
            >
              <span className="font-medium">{format(day, "d")}</span>
              <ul className="mt-2 space-y-1">
                {dots.slice(0, 4).map((t) => (
                  <li key={t.id}>
                    <Link
                      href={taskProfileHref(t.projectId, t.id)}
                      className="line-clamp-2 block rounded bg-primary/10 px-1 py-0.5 text-[11px] leading-tight text-primary hover:bg-primary/20"
                    >
                      {t.title}
                    </Link>
                  </li>
                ))}
              </ul>
              {dots.length > 4 ? (
                <p className="mt-1 text-[10px] text-muted-foreground">
                  +{dots.length - 4} more
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
