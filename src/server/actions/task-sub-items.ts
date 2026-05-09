"use server";

import { revalidatePath } from "next/cache";
import {
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/client";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import {
  createTaskSubItemSchema,
  promoteTaskSubItemSchema,
  updateTaskSubItemSchema,
} from "@/lib/validators/task-sub-item";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { requireSessionUser, requireProjectForUser } from "@/server/auth-context";
import { recordActivity } from "@/server/activity";
import { recomputeProjectTaskForecasts } from "@/server/task-forecast";
import { taskProfileHref } from "@/lib/task-profile-href";
import {
  initialStatusTimestamps,
} from "@/lib/task-status-dates";

function draftsPath(projectId: string): string {
  return `/projects/${projectId}/drafts`;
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

async function workspaceIdForProject(projectId: string): Promise<string | null> {
  const p = await prisma.project.findUnique({
    where: { id: projectId },
    select: { workspaceId: true },
  });
  return p?.workspaceId ?? null;
}

async function assertTagIdsInWorkspace(
  workspaceId: string,
  tagIds: readonly string[],
): Promise<boolean> {
  if (tagIds.length === 0) return true;
  const unique = [...new Set(tagIds)];
  const n = await prisma.tag.count({
    where: { workspaceId, id: { in: unique } },
  });
  return n === unique.length;
}

async function nextSubItemPosition(parentTaskId: string): Promise<number> {
  const agg = await prisma.taskSubItem.aggregate({
    where: { parentTaskId, promotedTaskId: null },
    _max: { position: true },
  });
  return (agg._max.position ?? 0) + 1000;
}

async function nextTaskPosition(
  projectId: string,
  status: TaskStatus,
): Promise<number> {
  const agg = await prisma.task.aggregate({
    where: { projectId, status },
    _max: { position: true },
  });
  return (agg._max.position ?? 0) + 1000;
}

function revalidateSubItemPaths(
  projectId: string,
  parentTaskId: string,
): void {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(draftsPath(projectId));
  revalidatePath(taskProfileHref(projectId, parentTaskId));
}

export async function createTaskSubItemAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = createTaskSubItemSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  await requireProjectForUser(user.id, parsed.data.projectId);

  const workspaceId = await workspaceIdForProject(parsed.data.projectId);
  if (!workspaceId) {
    return failure("Project not found.");
  }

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

  const okGroup = await assertTaskGroupInProject(
    parsed.data.projectId,
    parsed.data.groupId,
  );
  if (!okGroup) {
    return failure("Invalid task group for this project.");
  }

  const rawExtras = parsed.data.additionalTagIds ?? [];
  const extraIds = [...new Set(rawExtras)];
  if (extraIds.length > 0) {
    const okTags = await assertTagIdsInWorkspace(workspaceId, extraIds);
    if (!okTags) {
      return failure("One or more tags are invalid for this workspace.");
    }
  }

  const position = await nextSubItemPosition(parsed.data.parentTaskId);

  const row = await prisma.$transaction(async (tx) => {
    const sub = await tx.taskSubItem.create({
      data: {
        parentTaskId: parsed.data.parentTaskId,
        projectId: parsed.data.projectId,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        groupId: parsed.data.groupId ?? null,
        position,
        status: TaskStatus.TODO,
        createdById: user.id,
      },
    });

    if (extraIds.length > 0) {
      await tx.taskSubItemTag.createMany({
        data: extraIds.map((tagId) => ({
          subItemId: sub.id,
          tagId,
        })),
        skipDuplicates: true,
      });
    }

    return sub;
  });

  revalidateSubItemPaths(parsed.data.projectId, parsed.data.parentTaskId);
  return success({ id: row.id });
}

export async function updateTaskSubItemAction(
  subItemId: string,
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = updateTaskSubItemSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  const existing = await prisma.taskSubItem.findFirst({
    where: { id: subItemId, promotedTaskId: null },
    select: {
      projectId: true,
      parentTaskId: true,
    },
  });
  if (!existing) {
    return failure("Draft sub-item not found or already promoted.");
  }

  await requireProjectForUser(user.id, existing.projectId);

  const workspaceId = await workspaceIdForProject(existing.projectId);
  if (!workspaceId) {
    return failure("Project not found.");
  }

  if (parsed.data.groupId !== undefined) {
    const ok = await assertTaskGroupInProject(
      existing.projectId,
      parsed.data.groupId,
    );
    if (!ok) {
      return failure("Invalid task group for this project.");
    }
  }

  if (parsed.data.additionalTagIds !== undefined) {
    const extraIds = [...new Set(parsed.data.additionalTagIds)];
    if (extraIds.length > 0) {
      const okTags = await assertTagIdsInWorkspace(workspaceId, extraIds);
      if (!okTags) {
        return failure("One or more tags are invalid for this workspace.");
      }
    }
  }

  const data: Prisma.TaskSubItemUncheckedUpdateInput = {};
  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.description !== undefined) {
    data.description = parsed.data.description;
  }
  if (parsed.data.groupId !== undefined) data.groupId = parsed.data.groupId;
  if (parsed.data.status !== undefined) data.status = parsed.data.status;

  await prisma.$transaction(async (tx) => {
    await tx.taskSubItem.update({
      where: { id: subItemId },
      data,
    });

    if (parsed.data.additionalTagIds !== undefined) {
      const extraIds = [...new Set(parsed.data.additionalTagIds)];
      await tx.taskSubItemTag.deleteMany({ where: { subItemId } });
      if (extraIds.length > 0) {
        await tx.taskSubItemTag.createMany({
          data: extraIds.map((tagId) => ({
            subItemId,
            tagId,
          })),
          skipDuplicates: true,
        });
      }
    }
  });

  revalidateSubItemPaths(existing.projectId, existing.parentTaskId);
  return success({ id: subItemId });
}

export async function promoteTaskSubItemAction(
  input: unknown,
): Promise<ActionResult<{ readonly taskId: string }>> {
  const user = await requireSessionUser();
  const parsed = promoteTaskSubItemSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  const sub = await prisma.taskSubItem.findFirst({
    where: {
      id: parsed.data.subItemId,
      promotedTaskId: null,
    },
    select: {
      id: true,
      title: true,
      description: true,
      groupId: true,
      status: true,
      projectId: true,
      parentTaskId: true,
    },
  });

  if (!sub) {
    return failure("Draft sub-item not found or already promoted.");
  }

  await requireProjectForUser(user.id, sub.projectId);

  const [parentRows, extraRows] = await Promise.all([
    prisma.taskTag.findMany({
      where: { taskId: sub.parentTaskId },
      select: { tagId: true },
    }),
    prisma.taskSubItemTag.findMany({
      where: { subItemId: sub.id },
      select: { tagId: true },
    }),
  ]);

  const mergedTagIds = [
    ...new Set([
      ...parentRows.map((r) => r.tagId),
      ...extraRows.map((r) => r.tagId),
    ]),
  ];

  const position = await nextTaskPosition(sub.projectId, sub.status);
  const now = new Date();
  const stamps = initialStatusTimestamps(sub.status, now);

  const tagsPayload =
    mergedTagIds.length > 0
      ? {
          create: mergedTagIds.map((tagId) => ({ tagId })),
        }
      : undefined;

  const created = await prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title: sub.title,
        description: sub.description ?? null,
        status: sub.status,
        priority: TaskPriority.MEDIUM,
        dueDate: null,
        estimatedEndDate: null,
        startedAt: stamps.startedAt ?? null,
        completedAt: stamps.completedAt ?? null,
        assigneeId: null,
        groupId: sub.groupId,
        parentTaskId: sub.parentTaskId,
        position,
        projectId: sub.projectId,
        createdById: user.id,
        tags: tagsPayload,
      },
    });

    await tx.taskSubItem.update({
      where: { id: sub.id },
      data: {
        promotedTaskId: task.id,
        promotedAt: now,
      },
    });

    return task;
  });

  await recordActivity({
    type: "TASK_CREATED",
    payload: { title: created.title },
    actorId: user.id,
    projectId: sub.projectId,
    taskId: created.id,
  });

  const profilePath = taskProfileHref(sub.projectId, sub.parentTaskId);
  const newTaskPath = taskProfileHref(sub.projectId, created.id);
  revalidatePath(`/projects/${sub.projectId}`);
  revalidatePath(draftsPath(sub.projectId));
  revalidatePath(profilePath);
  revalidatePath(newTaskPath);
  await recomputeProjectTaskForecasts(sub.projectId);

  return success({ taskId: created.id });
}
