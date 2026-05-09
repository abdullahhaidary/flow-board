"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import {
  createGroupSchema,
  reorderGroupsSchema,
  updateGroupSchema,
} from "@/lib/validators/group";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { requireSessionUser, requireProjectForUser } from "@/server/auth-context";
import { recordActivity } from "@/server/activity";

async function nextGroupPosition(projectId: string): Promise<number> {
  const agg = await prisma.taskGroup.aggregate({
    where: { projectId },
    _max: { position: true },
  });
  return (agg._max.position ?? 0) + 1000;
}

export async function createGroupAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = createGroupSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Validation failed",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  await requireProjectForUser(user.id, parsed.data.projectId);

  try {
    const position = await nextGroupPosition(parsed.data.projectId);
    const group = await prisma.taskGroup.create({
      data: {
        name: parsed.data.name,
        color: parsed.data.color ?? "#94a3b8",
        position,
        projectId: parsed.data.projectId,
      },
    });

    await recordActivity({
      type: "GROUP_CREATED",
      payload: { groupName: group.name, color: group.color },
      actorId: user.id,
      projectId: parsed.data.projectId,
      taskId: null,
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    return success({ id: group.id });
  } catch {
    return failure("A group with this name already exists in this project.");
  }
}

export async function updateGroupAction(
  groupId: string,
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = updateGroupSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Validation failed",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  const existing = await prisma.taskGroup.findUnique({
    where: { id: groupId },
    select: { projectId: true, name: true },
  });
  if (!existing) {
    return failure("Group not found");
  }

  await requireProjectForUser(user.id, existing.projectId);

  const data: Prisma.TaskGroupUpdateInput = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.color !== undefined) data.color = parsed.data.color;

  try {
    const group = await prisma.taskGroup.update({
      where: { id: groupId },
      data,
    });

    await recordActivity({
      type: "GROUP_UPDATED",
      payload: { groupName: group.name },
      actorId: user.id,
      projectId: existing.projectId,
      taskId: null,
    });

    revalidatePath(`/projects/${existing.projectId}`);
    return success({ id: group.id });
  } catch {
    return failure("Could not update — name may already be taken.");
  }
}

export async function deleteGroupAction(
  groupId: string,
): Promise<ActionResult<{ readonly deleted: true }>> {
  const user = await requireSessionUser();

  const existing = await prisma.taskGroup.findUnique({
    where: { id: groupId },
    select: { projectId: true, name: true },
  });
  if (!existing) {
    return failure("Group not found");
  }

  await requireProjectForUser(user.id, existing.projectId);

  await prisma.taskGroup.delete({ where: { id: groupId } });

  await recordActivity({
    type: "GROUP_DELETED",
    payload: { groupName: existing.name },
    actorId: user.id,
    projectId: existing.projectId,
    taskId: null,
  });

  revalidatePath(`/projects/${existing.projectId}`);
  return success({ deleted: true });
}

export async function reorderGroupsAction(
  input: unknown,
): Promise<ActionResult<{ readonly synced: true }>> {
  const user = await requireSessionUser();
  const parsed = reorderGroupsSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Validation failed",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  await requireProjectForUser(user.id, parsed.data.projectId);

  const groups = await prisma.taskGroup.findMany({
    where: { projectId: parsed.data.projectId },
    select: { id: true },
  });
  const idSet = new Set(groups.map((g) => g.id));
  if (parsed.data.orderedIds.length !== idSet.size) {
    return failure("Invalid group order.");
  }
  if (!parsed.data.orderedIds.every((id) => idSet.has(id))) {
    return failure("Invalid group order.");
  }

  await prisma.$transaction(
    parsed.data.orderedIds.map((id, index) =>
      prisma.taskGroup.update({
        where: { id },
        data: { position: (index + 1) * 1000 },
      }),
    ),
  );

  revalidatePath(`/projects/${parsed.data.projectId}`);
  return success({ synced: true });
}
