"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { failure, success, type ActionResult } from "@/lib/action-result";
import {
  requireSessionUser,
  requireWorkspaceMembership,
} from "@/server/auth-context";
import { recordActivity } from "@/server/activity";
import { z } from "zod";

const inviteSchema = z.object({
  workspaceId: z.string().cuid(),
  email: z.string().trim().email(),
});

export async function inviteWorkspaceMemberAction(
  input: unknown,
): Promise<ActionResult<{ readonly added: boolean }>> {
  const user = await requireSessionUser();
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  await requireWorkspaceMembership(user.id, parsed.data.workspaceId, "ADMIN");

  const invitee = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (!invitee) {
    return failure("No user registered with that email");
  }

  const existing = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: parsed.data.workspaceId,
        userId: invitee.id,
      },
    },
  });
  if (existing) {
    return failure("User is already in this workspace");
  }

  await prisma.workspaceMember.create({
    data: {
      workspaceId: parsed.data.workspaceId,
      userId: invitee.id,
      role: "MEMBER",
    },
  });

  await recordActivity({
    type: "WORKSPACE_MEMBER_ADDED",
    payload: { memberEmail: invitee.email },
    actorId: user.id,
    projectId: null,
    taskId: null,
  });

  revalidatePath("/", "layout");
  return success({ added: true });
}
