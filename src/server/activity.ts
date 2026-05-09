import type { ActivityType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";

export type ActivityPayload =
  | { readonly title: string }
  | { readonly changes?: readonly string[] }
  | { readonly fromStatus: string; readonly toStatus: string }
  | { readonly name: string }
  | { readonly memberEmail: string }
  | { readonly tagName: string; readonly color: string }
  | { readonly groupName: string; readonly color?: string }
  | Record<string, never>;

export async function recordActivity(input: {
  readonly type: ActivityType;
  readonly payload: ActivityPayload;
  readonly actorId: string;
  readonly projectId?: string | null;
  readonly taskId?: string | null;
}): Promise<void> {
  await prisma.activity.create({
    data: {
      type: input.type,
      payload: input.payload as Prisma.InputJsonValue,
      actorId: input.actorId,
      projectId: input.projectId ?? undefined,
      taskId: input.taskId ?? undefined,
    },
  });
}
