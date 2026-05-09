"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { createTagSchema } from "@/lib/validators/tag";
import { failure, success, type ActionResult } from "@/lib/action-result";
import {
  requireSessionUser,
  requireWorkspaceMembership,
} from "@/server/auth-context";
import { recordActivity } from "@/server/activity";

export async function createTagAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = createTagSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  await requireWorkspaceMembership(user.id, parsed.data.workspaceId);

  try {
    const tag = await prisma.tag.create({
      data: {
        name: parsed.data.name,
        color: parsed.data.color,
        workspaceId: parsed.data.workspaceId,
      },
    });

    await recordActivity({
      type: "TAG_CREATED",
      payload: { tagName: tag.name, color: tag.color },
      actorId: user.id,
      projectId: null,
      taskId: null,
    });

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    return success({ id: tag.id });
  } catch {
    return failure("A tag with this name already exists in this workspace");
  }
}
