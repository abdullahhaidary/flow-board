"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { createCommentSchema } from "@/lib/validators/comment";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { requireSessionUser, requireProjectForUser } from "@/server/auth-context";
import { recordActivity } from "@/server/activity";
import { taskProfileHref } from "@/lib/task-profile-href";
import {
  ALLOWED_COMMENT_IMAGE_MIMES,
  assertStoredFileExists,
} from "@/lib/comment-uploads";

export async function createCommentAction(
  input: unknown,
): Promise<ActionResult<{ readonly id: string }>> {
  const user = await requireSessionUser();
  const parsed = createCommentSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Validation failed", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }

  const task = await prisma.task.findUnique({
    where: { id: parsed.data.taskId },
    select: { projectId: true, title: true },
  });
  if (!task) {
    return failure("Task not found");
  }

  await requireProjectForUser(user.id, task.projectId);

  const attachments = parsed.data.attachments ?? [];

  for (const a of attachments) {
    if (!ALLOWED_COMMENT_IMAGE_MIMES.has(a.mimeType)) {
      return failure("Invalid attachment type.");
    }
    const ok = await assertStoredFileExists(a.storageKey);
    if (!ok) {
      return failure("One or more uploads are missing. Upload again.");
    }
  }

  const comment = await prisma.$transaction(async (tx) => {
    const c = await tx.comment.create({
      data: {
        content: parsed.data.content,
        taskId: parsed.data.taskId,
        authorId: user.id,
      },
    });

    if (attachments.length > 0) {
      await tx.commentAttachment.createMany({
        data: attachments.map((a) => ({
          commentId: c.id,
          fileName: a.fileName,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
          storageKey: a.storageKey,
        })),
      });
    }

    return c;
  });

  await recordActivity({
    type: "COMMENT_ADDED",
    payload: { title: task.title },
    actorId: user.id,
    projectId: task.projectId,
    taskId: parsed.data.taskId,
  });

  const profilePath = taskProfileHref(task.projectId, parsed.data.taskId);
  revalidatePath(`/projects/${task.projectId}`);
  revalidatePath(profilePath);
  return success({ id: comment.id });
}
