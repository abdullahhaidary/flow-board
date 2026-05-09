import { z } from "zod";
import { TaskStatus } from "@/generated/prisma/browser";

export const createTaskSubItemSchema = z.object({
  parentTaskId: z.string().cuid(),
  projectId: z.string().cuid(),
  title: z.string().trim().min(1, "Title is required").max(300),
  description: z.string().trim().max(10000).optional().nullable(),
  groupId: z.string().cuid().optional().nullable(),
  /** Extra tags beyond the parent task (optional); merged with parent tags on promote. */
  additionalTagIds: z.array(z.string().cuid()).max(50).optional(),
});

export type CreateTaskSubItemInput = z.infer<typeof createTaskSubItemSchema>;

export const updateTaskSubItemSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().max(10000).optional().nullable(),
  groupId: z.string().cuid().optional().nullable(),
  status: z.nativeEnum(TaskStatus).optional(),
  /** Replace the set of extra-only tags (omit to leave unchanged). */
  additionalTagIds: z.array(z.string().cuid()).max(50).optional(),
});

export type UpdateTaskSubItemInput = z.infer<typeof updateTaskSubItemSchema>;

export const promoteTaskSubItemSchema = z.object({
  subItemId: z.string().cuid(),
});
