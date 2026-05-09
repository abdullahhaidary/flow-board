"use client";

import * as React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { TaskStatus } from "@/generated/prisma/browser";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TaskBoardGroup, TaskBoardTask } from "@/components/kanban/task-board-types";
import { TaskCard } from "@/components/kanban/task-card";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { chunkByTaskGroupId } from "@/lib/group-items-by-task-group";
import { taskProfileHref } from "@/lib/task-profile-href";

const LABELS: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export function KanbanColumn(props: {
  readonly projectId: string;
  readonly status: TaskStatus;
  readonly groups: readonly TaskBoardGroup[];
  readonly tasks: readonly TaskBoardTask[];
  readonly onOpenTask: (taskId: string) => void;
  readonly onAddTask: () => void;
}) {
  const { setNodeRef } = useDroppable({
    id: props.status,
  });

  const ids = props.tasks.map((t) => t.id);

  const sections = React.useMemo(() => {
    const rows = chunkByTaskGroupId(props.tasks, props.groups);
    return rows.map((r) => ({
      key: r.key,
      label: r.label,
      color: r.color,
      tasks: r.items,
    }));
  }, [props.tasks, props.groups]);

  const [collapsed, setCollapsed] = React.useState<ReadonlySet<string>>(
    () => new Set(),
  );

  function toggleSection(key: string): void {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="flex min-h-[420px] flex-col rounded-2xl border border-border bg-muted/40">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">{LABELS[props.status]}</h2>
          <p className="text-xs text-muted-foreground">
            {props.tasks.length} tasks
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={props.onAddTask}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      <ScrollArea className="flex-1 px-2 pb-2 pt-2">
        <div ref={setNodeRef} className="min-h-[200px] space-y-3">
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            {sections.map((sec) => {
              const isCollapsed = collapsed.has(sec.key);
              return (
                <div key={sec.key} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleSection(sec.key)}
                    className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left text-xs font-semibold text-muted-foreground hover:bg-muted/80"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                    )}
                    {sec.color ? (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: sec.color }}
                        aria-hidden
                      />
                    ) : null}
                    <span className="truncate">{sec.label}</span>
                    <span className="ml-auto text-[10px] tabular-nums opacity-80">
                      {sec.tasks.length}
                    </span>
                  </button>
                  <div
                    className={cn(
                      "space-y-2 pl-1",
                      isCollapsed && "hidden",
                    )}
                  >
                    {sec.tasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        profileHref={taskProfileHref(props.projectId, task.id)}
                        onQuickEdit={() => props.onOpenTask(task.id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </SortableContext>
          {props.tasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Drop tasks here or add new
            </p>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
