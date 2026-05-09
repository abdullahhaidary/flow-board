"use server";

import { revalidatePath } from "next/cache";
import {
  TaskStatus,
  type Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { syncBoardSchema } from "@/lib/validators/board";
import {
  createTaskSchema,
  moveTaskSchema,
  updateTaskScheduleSchema,
  updateTaskSchema,
} from "@/lib/validators/task";
import {
  initialStatusTimestamps,
  statusTransitionDates,
} from "@/lib/task-status-dates";
import { failure, success, type ActionResult } from "@/lib/action-result";
import {
  requireSessionUser,
  requireProjectForUser,
} from "@/server/auth-context";
import { recordActivity } from "@/server/activity";
import { recomputeProjectTaskForecasts } from "@/server/task-forecast";

async function nextPosition(
  projectId: string,
  status: TaskStatus,
): Promise<number> {
  const agg = await prisma.task.aggregate({
    where: { projectId, status },
    _max: { position: true },
  });
  return (agg._max.position ?? 0) + 1000;
}

async function assertTaskGroupInProject(
  projectId: string,
  groupId: string | null | undefined,
): Promise<boolean> {
  if (groupId == null || groupId === undefined) return true;
  const g = await prisma.taskGroup.findFirst({
    where: { id: groupId, projectId },
    select: { id: true },
  });
  return !!g;
}

export async function createTaskAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  await requireProjectForUser(user.id, parsed.data.projectId);

  const okGroup = await assertTaskGroupInProject(
    parsed.data.projectId,
    parsed.data.groupId,
  );
  if (!okGroup) {
    return failure("Invalid task group for this project.");
  }

  if (parsed.data.parentTaskId) {
    const parent = await prisma.task.findFirst({
      where: {
        id: parsed.data.parentTaskId,
        projectId: parsed.data.projectId,
      },
      select: { id: true },
    });
    if (!parent) {
      return failure("Parent task not found in this project.");
    }
  }

  const status = parsed.data.status ?? TaskStatus.TODO;
  const position = await nextPosition(parsed.data.projectId, status);
  const now = new Date();
  const stamps = initialStatusTimestamps(status, now);

  const task = await prisma.task.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      status,
      priority: parsed.data.priority ?? undefined,
      dueDate: parsed.data.dueDate ?? null,
      estimatedEndDate: parsed.data.estimatedEndDate ?? null,
      startedAt: stamps.startedAt ?? null,
      completedAt: stamps.completedAt ?? null,
      assigneeId: parsed.data.assigneeId ?? null,
      groupId: parsed.data.groupId ?? null,
      parentTaskId: parsed.data.parentTaskId ?? null,
      position,
      projectId: parsed.data.projectId,
      createdById: user.id,
      tags:
        parsed.data.tagIds && parsed.data.tagIds.length > 0
          ? {
              create: parsed.data.tagIds.map((tagId) => ({ tagId })),
            }
          : undefined,
    },
  });

  await recordActivity({
    type: "TASK_CREATED",
    payload: { title: task.title },
    actorId: user.id,
    projectId: task.projectId,
    taskId: task.id,
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  await recomputeProjectTaskForecasts(parsed.data.projectId);
  return success({ id: task.id });
}

export async function updateTaskAction(
  taskId: string,
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      projectId: true,
      status: true,
      startedAt: true,
      completedAt: true,
    },
  });
  if (!existing) {
    return failure("Task not found");
  }

  await requireProjectForUser(user.id, existing.projectId);

  if (parsed.data.groupId !== undefined) {
    const ok = await assertTaskGroupInProject(
      existing.projectId,
      parsed.data.groupId,
    );
    if (!ok) {
      return failure("Invalid task group for this project.");
    }
  }

  const data: Prisma.TaskUpdateInput = {};
  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.description !== undefined) {
    data.description = parsed.data.description;
  }
  if (parsed.data.priority !== undefined) data.priority = parsed.data.priority;
  if (parsed.data.dueDate !== undefined) data.dueDate = parsed.data.dueDate;
  if (parsed.data.estimatedEndDate !== undefined) {
    data.estimatedEndDate = parsed.data.estimatedEndDate;
  }
  if (parsed.data.assigneeId !== undefined) {
    if (parsed.data.assigneeId === null) {
      data.assignee = { disconnect: true };
    } else {
      data.assignee = { connect: { id: parsed.data.assigneeId } };
    }
  }
  if (parsed.data.groupId !== undefined) {
    if (parsed.data.groupId === null) {
      data.group = { disconnect: true };
    } else {
      data.group = { connect: { id: parsed.data.groupId } };
    }
  }

  if (parsed.data.status !== undefined) {
    if (parsed.data.status !== existing.status) {
      const ts = statusTransitionDates(
        existing.status,
        parsed.data.status,
        existing.startedAt,
        existing.completedAt,
        new Date(),
      );
      if (ts.startedAt !== undefined) data.startedAt = ts.startedAt;
      if (ts.completedAt !== undefined) data.completedAt = ts.completedAt;
    }
    data.status = parsed.data.status;
  }

  const task = await prisma.task.update({
    where: { id: taskId },
    data: {
      ...data,
      ...(parsed.data.tagIds !== undefined
        ? {
            tags: {
              deleteMany: {},
              create: parsed.data.tagIds.map((tagId) => ({ tagId })),
            },
          }
        : {}),
    },
  });

  await recordActivity({
    type: "TASK_UPDATED",
    payload: { title: task.title },
    actorId: user.id,
    projectId: task.projectId,
    taskId: task.id,
  });

  revalidatePath(`/projects/${existing.projectId}`);
  await recomputeProjectTaskForecasts(existing.projectId);
  return success({ id: task.id });
}

export async function deleteTaskAction(
  taskId: string,
): Promise<ActionResult<{ readonly deleted: true }>> {
  const user = await requireSessionUser();
  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: { projectId: true, title: true },
  });
  if (!existing) {
    return failure("Task not found");
  }

  await requireProjectForUser(user.id, existing.projectId);

  await prisma.task.delete({ where: { id: taskId } });

  await recomputeProjectTaskForecasts(existing.projectId);

  await recordActivity({
    type: "TASK_DELETED",
    payload: { title: existing.title },
    actorId: user.id,
    projectId: existing.projectId,
    taskId: null,
  });

  revalidatePath(`/projects/${existing.projectId}`);
  return success({ deleted: true });
}

export async function moveTaskAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  await requireProjectForUser(user.id, parsed.data.projectId);

  const task = await prisma.task.findFirst({
    where: {
      id: parsed.data.taskId,
      projectId: parsed.data.projectId,
    },
    select: {
      status: true,
      startedAt: true,
      completedAt: true,
    },
  });
  if (!task) {
    return failure("Task not found");
  }

  const columnTasks = await prisma.task.findMany({
    where: {
      projectId: parsed.data.projectId,
      status: parsed.data.status,
      NOT: { id: parsed.data.taskId },
    },
    orderBy: { position: "asc" },
    select: { id: true, position: true },
  });

  let newPosition: number;
  if (parsed.data.afterTaskId === null) {
    const first = columnTasks[0];
    newPosition = first ? first.position - 500 : 0;
  } else {
    const idx = columnTasks.findIndex((t) => t.id === parsed.data.afterTaskId);
    if (idx === -1) {
      newPosition = await nextPosition(parsed.data.projectId, parsed.data.status);
    } else {
      const prev = columnTasks[idx];
      const next = columnTasks[idx + 1];
      if (next) {
        newPosition = (prev.position + next.position) / 2;
      } else {
        newPosition = prev.position + 1000;
      }
    }
  }

  const now = new Date();
  const ts = statusTransitionDates(
    task.status,
    parsed.data.status,
    task.startedAt,
    task.completedAt,
    now,
  );

  const updated = await prisma.task.update({
    where: { id: parsed.data.taskId },
    data: {
      status: parsed.data.status,
      position: newPosition,
      ...(ts.startedAt !== undefined ? { startedAt: ts.startedAt } : {}),
      ...(ts.completedAt !== undefined ? { completedAt: ts.completedAt } : {}),
    },
  });

  await recordActivity({
    type: "TASK_MOVED",
    payload: {
      fromStatus: task.status,
      toStatus: parsed.data.status,
    },
    actorId: user.id,
    projectId: updated.projectId,
    taskId: updated.id,
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  await recomputeProjectTaskForecasts(parsed.data.projectId);
  return success({ id: updated.id });
}

const BOARD_STATUSES: readonly TaskStatus[] = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
];

export async function syncBoardAction(
  input: unknown,
): Promise<ActionResult<{ readonly synced: true }>> {
  const user = await requireSessionUser();
  const parsed = syncBoardSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Validation failed",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  await requireProjectForUser(user.id, parsed.data.projectId);

  const existing = await prisma.task.findMany({
    where: { projectId: parsed.data.projectId },
    select: {
      id: true,
      status: true,
      startedAt: true,
      completedAt: true,
    },
  });
  const idSet = new Set(existing.map((t) => t.id));
  const flat = BOARD_STATUSES.flatMap((s) => parsed.data.columns[s]);
  if (flat.length !== idSet.size) {
    return failure("Board is out of sync. Refresh the page.");
  }
  if (!flat.every((id) => idSet.has(id))) {
    return failure("Board is out of sync. Refresh the page.");
  }
  if (new Set(flat).size !== flat.length) {
    return failure("Duplicate tasks in board payload.");
  }

  const byId = new Map(existing.map((t) => [t.id, t]));
  const now = new Date();

  await prisma.$transaction(
    BOARD_STATUSES.flatMap((status) =>
      parsed.data.columns[status].map((id, index) => {
        const row = byId.get(id);
        if (!row) {
          throw new Error("TASK_ROW_MISSING");
        }
        const ts = statusTransitionDates(
          row.status,
          status,
          row.startedAt,
          row.completedAt,
          now,
        );
        return prisma.task.update({
          where: { id },
          data: {
            status,
            position: (index + 1) * 1000,
            ...(ts.startedAt !== undefined ? { startedAt: ts.startedAt } : {}),
            ...(ts.completedAt !== undefined ? { completedAt: ts.completedAt } : {}),
          },
        });
      }),
    ),
  );

  revalidatePath(`/projects/${parsed.data.projectId}`);
  await recomputeProjectTaskForecasts(parsed.data.projectId);
  return success({ synced: true });
}

export async function updateTaskScheduleAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = updateTaskScheduleSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Validation failed",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  await requireProjectForUser(user.id, parsed.data.projectId);

  const task = await prisma.task.findFirst({
    where: {
      id: parsed.data.taskId,
      projectId: parsed.data.projectId,
    },
    select: {
      id: true,
      projectId: true,
      dueDate: true,
      estimatedEndDate: true,
    },
  });
  if (!task) {
    return failure("Task not found");
  }

  const startDate = new Date(parsed.data.startDate);
  const endDate = new Date(parsed.data.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return failure("Invalid schedule dates.");
  }
  if (endDate < startDate) {
    return failure("End date cannot be before start date.");
  }

  await prisma.task.update({
    where: { id: task.id },
    data: {
      startedAt: startDate,
      dueDate: endDate,
      ...(task.estimatedEndDate !== null ? { estimatedEndDate: endDate } : {}),
    },
  });

  await recordActivity({
    type: "TASK_UPDATED",
    payload: {
      title: "Schedule updated",
    },
    actorId: user.id,
    projectId: task.projectId,
    taskId: task.id,
  });

  revalidatePath(`/projects/${task.projectId}`);
  revalidatePath(`/projects/${task.projectId}/charts`);
  revalidatePath(`/reports/${task.projectId}`);
  await recomputeProjectTaskForecasts(task.projectId);
  return success({ id: task.id });
}
