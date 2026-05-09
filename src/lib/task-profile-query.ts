import type { Prisma } from "@/generated/prisma/client";

export function buildTaskProfileWhere(
  taskId: string,
  projectId: string,
  userId: string,
): Prisma.TaskWhereInput {
  return {
    id: taskId,
    projectId,
    project: {
      workspace: {
        members: {
          some: {
            userId,
          },
        },
      },
    },
  };
}
