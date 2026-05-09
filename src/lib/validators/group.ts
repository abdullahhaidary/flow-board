import { z } from "zod";

const hexColor = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex color like #6366f1");

export const createGroupSchema = z.object({
  projectId: z.string().cuid(),
  name: z.string().trim().min(1, "Name is required").max(100),
  color: hexColor.optional(),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;

export const updateGroupSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  color: hexColor.optional(),
});

export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;

export const reorderGroupsSchema = z.object({
  projectId: z.string().cuid(),
  orderedIds: z.array(z.string().cuid()).min(1),
});

export type ReorderGroupsInput = z.infer<typeof reorderGroupsSchema>;
