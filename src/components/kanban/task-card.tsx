"use client";

import * as React from "react";
import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Circle,
  Flame,
  GripVertical,
  Pencil,
  Telescope,
} from "lucide-react";
import type { TaskPriority } from "@/generated/prisma/browser";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TaskBoardTask } from "@/components/kanban/task-board-types";

function PriorityIcon({ priority }: { readonly priority: TaskPriority }) {
  switch (priority) {
    case "LOW":
      return <ArrowDown className="h-3.5 w-3.5 text-slate-400" aria-hidden />;
    case "MEDIUM":
      return <Circle className="h-3.5 w-3.5 text-amber-500" aria-hidden />;
    case "HIGH":
      return <ArrowUp className="h-3.5 w-3.5 text-orange-500" aria-hidden />;
    case "URGENT":
      return <Flame className="h-3.5 w-3.5 text-red-500" aria-hidden />;
    default:
      return <AlertCircle className="h-3.5 w-3.5" aria-hidden />;
  }
}

export function TaskCard(props: {
  readonly task: TaskBoardTask;
  /** When set (and not `dragOverlay`), main card body links to the task profile. */
  readonly profileHref?: string;
  /** Opens quick edit dialog from the board; does not navigate. */
  readonly onQuickEdit?: () => void;
  readonly dragOverlay?: boolean;
}): React.ReactElement {
  const sortable = useSortable({
    id: props.task.id,
    disabled: props.dragOverlay === true,
  });

  const style = props.dragOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      };

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium leading-snug">{props.task.title}</span>
        <PriorityIcon priority={props.task.priority} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {props.task.dueDate ? (
          <span className="flex items-center gap-1" title="Due date">
            <Calendar className="h-3 w-3 shrink-0" aria-hidden />
            {format(new Date(props.task.dueDate), "MMM d, yyyy")}
          </span>
        ) : null}
        {props.task.estimatedEndDate ? (
          <span className="flex items-center gap-1" title="Estimated end">
            <CalendarClock className="h-3 w-3 shrink-0" aria-hidden />
            Est. {format(new Date(props.task.estimatedEndDate), "MMM d")}
          </span>
        ) : null}
        {props.task.forecastEndDate ? (
          <span className="flex items-center gap-1" title="Forecast end">
            <Telescope className="h-3 w-3 shrink-0" aria-hidden />
            Forecast {format(new Date(props.task.forecastEndDate), "MMM d, yyyy")}
          </span>
        ) : null}
        {props.task.completedAt ? (
          <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            Done {format(new Date(props.task.completedAt), "MMM d")}
          </span>
        ) : null}
      </div>
      {props.task.tags.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {props.task.tags.map((tt) => (
            <Badge
              key={tt.tag.id}
              variant="secondary"
              className="text-[10px]"
              style={{
                borderColor: tt.tag.color,
                color: tt.tag.color,
              }}
            >
              {tt.tag.name}
            </Badge>
          ))}
        </div>
      ) : null}
    </>
  );

  const mainContent =
    props.dragOverlay || !props.profileHref ? (
      <div className="min-w-0 flex-1 text-left">{body}</div>
    ) : (
      <Link
        href={props.profileHref}
        className="min-w-0 flex-1 rounded-md text-left outline-none ring-offset-background transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {body}
      </Link>
    );

  return (
    <div
      ref={props.dragOverlay ? undefined : sortable.setNodeRef}
      style={style}
      className={cn(
        "rounded-xl border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md",
        sortable.isDragging && "opacity-40",
      )}
    >
      <div className="flex gap-2">
        {!props.dragOverlay ? (
          <button
            type="button"
            className="mt-0.5 cursor-grab touch-none shrink-0 text-muted-foreground hover:text-foreground"
            aria-label="Drag to reorder"
            {...sortable.listeners}
            {...sortable.attributes}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        ) : null}
        {mainContent}
        {!props.dragOverlay && props.onQuickEdit ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mt-0.5 h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
            aria-label="Quick edit"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              props.onQuickEdit?.();
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
