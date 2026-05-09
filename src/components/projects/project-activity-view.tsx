"use client";

import * as React from "react";
import { format, parseISO } from "date-fns";
import Link from "next/link";
import { ActivityHeatmap } from "@/components/charts/activity-heatmap";
import { ActivityTypeDonut } from "@/components/charts/activity-type-donut";
import type { ActivityHeatmapDay } from "@/server/reports";
import type { ActivityTypeKey } from "@/lib/domain/activity-type";
import { taskProfileHref } from "@/lib/task-profile-href";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type ActivityTimelineRow = Readonly<{
  id: string;
  type: ActivityTypeKey;
  createdAt: string;
  actorName: string;
  taskId: string | null;
}>;

export type ProjectActivityViewProps = Readonly<{
  projectId: string;
  heatmapDays: readonly ActivityHeatmapDay[];
  typeCounts: Record<ActivityTypeKey, number>;
  activities: readonly ActivityTimelineRow[];
}>;

function typeAccent(type: ActivityTypeKey): string {
  switch (type) {
    case "TASK_CREATED":
    case "TASK_UPDATED":
    case "TASK_MOVED":
      return "bg-primary";
    case "TASK_DELETED":
    case "PROJECT_DELETED":
    case "GROUP_DELETED":
      return "bg-destructive";
    case "COMMENT_ADDED":
      return "bg-accent";
    default:
      return "bg-muted-foreground";
  }
}

export function ProjectActivityView(
  props: ProjectActivityViewProps,
): React.ReactElement {
  const grouped = React.useMemo(() => {
    const map = new Map<string, ActivityTimelineRow[]>();
    for (const a of props.activities) {
      const dayKey = format(parseISO(a.createdAt), "yyyy-MM-dd");
      const list = map.get(dayKey) ?? [];
      list.push(a);
      map.set(dayKey, list);
    }
    return [...map.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1));
  }, [props.activities]);

  if (props.activities.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-card py-12 text-center text-muted-foreground">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="pt-6">
            <h2 className="mb-4 text-sm font-semibold">Activity density</h2>
            <ActivityHeatmap days={props.heatmapDays} weeks={12} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <h2 className="mb-4 text-sm font-semibold">By type</h2>
            <ActivityTypeDonut counts={props.typeCounts} />
          </CardContent>
        </Card>
      </div>

      <div className="space-y-8">
        {grouped.map(([dayKey, rows]) => (
          <section key={dayKey}>
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">
              {format(parseISO(dayKey), "EEEE, MMMM d, yyyy")}
            </h3>
            <div className="space-y-2">
              {rows.map((a) => (
                <Card key={a.id}>
                  <CardContent className="flex flex-wrap items-baseline gap-3 py-4">
                    <span
                      className={cn(
                        "mt-1 h-2 w-2 shrink-0 rounded-full",
                        typeAccent(a.type),
                      )}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{a.actorName}</p>
                      <p className="text-sm text-muted-foreground">{a.type}</p>
                    </div>
                    {a.taskId ? (
                      <Link
                        href={taskProfileHref(props.projectId, a.taskId)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Task
                      </Link>
                    ) : (
                      <Link
                        href={`/projects/${props.projectId}`}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Board
                      </Link>
                    )}
                    <time
                      className="text-xs text-muted-foreground"
                      dateTime={a.createdAt}
                    >
                      {format(parseISO(a.createdAt), "HH:mm")}
                    </time>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
