import type { TaskPriority, TaskStatus } from "@/generated/prisma/browser";

export type TaskBoardGroup = Readonly<{
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly position: number;
}>;

export type TaskBoardTask = Readonly<{
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  estimatedEndDate: Date | null;
  forecastEndDate: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  position: number;
  groupId: string | null;
  tags: ReadonlyArray<{
    readonly tag: {
      readonly id: string;
      readonly name: string;
      readonly color: string;
    };
  }>;
  assignee: null | Readonly<{
    readonly id: string;
    readonly name: string;
    readonly image: string | null;
  }>;
}>;
