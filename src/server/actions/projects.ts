"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { ProjectStatus } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import {
  createProjectSchema,
  updateProjectSchema,
} from "@/lib/validators/project";
import { failure, success, type ActionResult } from "@/lib/action-result";
import {
  requireSessionUser,
  requireWorkspaceForUser,
  requireWorkspaceMembership,
  requireProjectForUser,
} from "@/server/auth-context";
import { recordActivity } from "@/server/activity";

export async function createProjectAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const { workspaceId } = await requireWorkspaceForUser(user.id);
  await requireWorkspaceMembership(user.id, workspaceId);

  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  const project = await prisma.project.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      color: parsed.data.color ?? "#6366f1",
      workspaceId,
      createdById: user.id,
      dueDate: parsed.data.dueDate ?? null,
      projectMembers: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
  });

  await recordActivity({
    type: "PROJECT_CREATED",
    payload: { name: project.name },
    actorId: user.id,
    projectId: project.id,
  });

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  return success({ id: project.id });
}

export async function updateProjectAction(
  projectId: string,
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  await requireProjectForUser(user.id, projectId);

  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  const data: Prisma.ProjectUpdateInput = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.description !== undefined) {
    data.description = parsed.data.description;
  }
  if (parsed.data.color !== undefined) data.color = parsed.data.color;
  if (parsed.data.dueDate !== undefined) data.dueDate = parsed.data.dueDate;
  if (parsed.data.status !== undefined) data.status = parsed.data.status;

  const project = await prisma.project.update({
    where: { id: projectId },
    data,
  });

  await recordActivity({
    type: "PROJECT_UPDATED",
    payload: { name: project.name },
    actorId: user.id,
    projectId: project.id,
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  return success({ id: project.id });
}

export async function deleteProjectAction(
  projectId: string,
): Promise<ActionResult<{ readonly deleted: true }>> {
  const user = await requireSessionUser();
  await requireProjectForUser(user.id, projectId);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true },
  });

  await prisma.project.delete({ where: { id: projectId } });

  if (project) {
    await recordActivity({
      type: "PROJECT_DELETED",
      payload: { name: project.name },
      actorId: user.id,
      projectId: null,
      taskId: null,
    });
  }

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  return success({ deleted: true });
}

export async function archiveProjectAction(
  projectId: string,
): Promise<ActionResult<{ readonly id: string }>> {
  return updateProjectAction(projectId, { status: ProjectStatus.ARCHIVED });
}
