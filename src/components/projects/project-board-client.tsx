"use client";

import * as React from "react";
import { TaskStatus } from "@/generated/prisma/browser";
import { TaskBoard } from "@/components/kanban/task-board";
import type {
  TaskBoardGroup,
  TaskBoardTask,
} from "@/components/kanban/task-board-types";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";

type Member = Readonly<{ id: string; name: string }>;
type Tag = Readonly<{ id: string; name: string; color: string }>;
type CommentRow = Readonly<{
  id: string;
  content: string;
  createdAt: string;
  author: { name: string };
}>;

type DialogUi =
  | { readonly state: "closed" }
  | { readonly state: "create"; readonly status: TaskStatus }
  | { readonly state: "edit"; readonly taskId: string };

export function ProjectBoardClient(props: {
  readonly projectId: string;
  readonly groups: readonly TaskBoardGroup[];
  readonly initialTasks: readonly TaskBoardTask[];
  readonly members: readonly Member[];
  readonly tags: readonly Tag[];
  readonly commentsByTaskId: Readonly<Record<string, readonly CommentRow[]>>;
}) {
  const [ui, setUi] = React.useState<DialogUi>({ state: "closed" });

  const activeTask = React.useMemo((): TaskBoardTask | null => {
    if (ui.state !== "edit") return null;
    return (
      props.initialTasks.find((t) => t.id === ui.taskId) ?? null
    );
  }, [props.initialTasks, ui]);

  const comments =
    ui.state === "edit"
      ? (props.commentsByTaskId[ui.taskId] ?? [])
      : [];

  return (
    <>
      <TaskBoard
        projectId={props.projectId}
        groups={props.groups}
        initialTasks={props.initialTasks}
        onOpenTask={(id) => {
          setUi({ state: "edit", taskId: id });
        }}
        onAddTask={(status) => {
          setUi({ state: "create", status });
        }}
      />
      <TaskFormDialog
        projectId={props.projectId}
        open={ui.state !== "closed"}
        onOpenChange={(open) => {
          if (!open) setUi({ state: "closed" });
        }}
        mode={
          ui.state === "create"
            ? "create"
            : ui.state === "edit"
              ? "edit"
              : "create"
        }
        defaultStatus={ui.state === "create" ? ui.status : "TODO"}
        task={activeTask}
        members={props.members}
        tags={props.tags}
        groups={props.groups}
        comments={comments}
      />
    </>
  );
}
