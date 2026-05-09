"use client";

import * as React from "react";
import {
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  defaultDropAnimationSideEffects,
  type DropAnimation,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { TaskStatus } from "@/generated/prisma/browser";
import { syncBoardAction } from "@/server/actions/tasks";
import { toast } from "sonner";
import type { TaskBoardGroup, TaskBoardTask } from "@/components/kanban/task-board-types";
import { KanbanColumn } from "@/components/kanban/kanban-column";
import { TaskCard } from "@/components/kanban/task-card";

const BOARD_STATUSES: readonly TaskStatus[] = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
];

function groupSortKey(
  groupId: string | null,
  groups: readonly TaskBoardGroup[],
): number {
  if (!groupId) {
    return Number.MAX_SAFE_INTEGER;
  }
  const g = groups.find((x) => x.id === groupId);
  return g?.position ?? 0;
}

function sortTasksForColumn(
  tasks: readonly TaskBoardTask[],
  groups: readonly TaskBoardGroup[],
): TaskBoardTask[] {
  return [...tasks].sort((a, b) => {
    const ga = groupSortKey(a.groupId, groups);
    const gb = groupSortKey(b.groupId, groups);
    if (ga !== gb) return ga - gb;
    return a.position - b.position;
  });
}

function groupByStatus(
  tasks: readonly TaskBoardTask[],
  groups: readonly TaskBoardGroup[],
): Record<TaskStatus, TaskBoardTask[]> {
  const empty: Record<TaskStatus, TaskBoardTask[]> = {
    TODO: [],
    IN_PROGRESS: [],
    DONE: [],
  };
  for (const t of tasks) {
    empty[t.status].push(t);
  }
  for (const s of BOARD_STATUSES) {
    empty[s] = sortTasksForColumn(empty[s], groups);
  }
  return empty;
}

function findContainer(
  columns: Record<TaskStatus, TaskBoardTask[]>,
  id: UniqueIdentifier,
): TaskStatus | undefined {
  const sid = String(id);
  if (BOARD_STATUSES.includes(sid as TaskStatus)) {
    return sid as TaskStatus;
  }
  return BOARD_STATUSES.find((s) => columns[s].some((t) => t.id === sid));
}

const dropAnimation: DropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: "0.5",
      },
    },
  }),
};

export function TaskBoard(props: {
  readonly projectId: string;
  readonly groups: readonly TaskBoardGroup[];
  readonly initialTasks: readonly TaskBoardTask[];
  readonly onOpenTask: (taskId: string) => void;
  readonly onAddTask: (status: TaskStatus) => void;
}) {
  const [columns, setColumns] = React.useState(() =>
    groupByStatus(props.initialTasks, props.groups),
  );
  const [activeId, setActiveId] = React.useState<UniqueIdentifier | null>(null);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync client board with server props after navigation
    setColumns(groupByStatus(props.initialTasks, props.groups));
  }, [props.initialTasks, props.groups]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );

  const activeTask = React.useMemo(() => {
    if (!activeId) return null;
    const sid = String(activeId);
    for (const s of BOARD_STATUSES) {
      const t = columns[s].find((x) => x.id === sid);
      if (t) return t;
    }
    return null;
  }, [activeId, columns]);

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id);
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeContainer = findContainer(columns, active.id);
    const overContainer = findContainer(columns, over.id);

    if (
      !activeContainer ||
      !overContainer ||
      activeContainer === overContainer
    ) {
      return;
    }

    setColumns((prev) => {
      const activeItems = prev[activeContainer];
      const overItems = prev[overContainer];
      const activeIndex = activeItems.findIndex((t) => t.id === active.id);
      if (activeIndex === -1) return prev;
      const moved = activeItems[activeIndex];
      const nextActive = [...activeItems];
      nextActive.splice(activeIndex, 1);
      const nextOver = [...overItems];
      let insertIndex = overItems.length;
      const overIdx = overItems.findIndex((t) => t.id === over.id);
      if (overIdx >= 0) insertIndex = overIdx;
      nextOver.splice(insertIndex, 0, {
        ...moved,
        status: overContainer,
      });
      return {
        ...prev,
        [activeContainer]: nextActive,
        [overContainer]: nextOver,
      };
    });
  }

  async function persistBoard(next: Record<TaskStatus, TaskBoardTask[]>) {
    const result = await syncBoardAction({
      projectId: props.projectId,
      columns: {
        TODO: next.TODO.map((t) => t.id),
        IN_PROGRESS: next.IN_PROGRESS.map((t) => t.id),
        DONE: next.DONE.map((t) => t.id),
      },
    });
    if (!result.ok) {
      toast.error(result.error);
      setColumns(groupByStatus(props.initialTasks, props.groups));
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    if (!over) {
      setColumns(groupByStatus(props.initialTasks, props.groups));
      return;
    }

    const activeContainer = findContainer(columns, active.id);
    const overContainer = findContainer(columns, over.id);

    if (!activeContainer || !overContainer) return;

    if (activeContainer === overContainer) {
      const items = columns[activeContainer];
      const oldIndex = items.findIndex((t) => t.id === active.id);
      const newIndex = items.findIndex((t) => t.id === over.id);
      if (oldIndex !== newIndex && oldIndex >= 0 && newIndex >= 0) {
        const nextList = arrayMove(items, oldIndex, newIndex);
        const next = {
          ...columns,
          [activeContainer]: nextList,
        };
        setColumns(next);
        void persistBoard(next);
        return;
      }
    }

    void persistBoard(columns);
  }

  return (
    <DndContext
      id={`project-board-dnd-${props.projectId}`}
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {BOARD_STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            projectId={props.projectId}
            status={status}
            groups={props.groups}
            tasks={columns[status]}
            onOpenTask={props.onOpenTask}
            onAddTask={() => props.onAddTask(status)}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={dropAnimation}>
        {activeTask ? (
          <div className="rotate-2 opacity-95">
            <TaskCard task={activeTask} dragOverlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
