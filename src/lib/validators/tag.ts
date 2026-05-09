import { z } from "zod";

export const createTagSchema = z.object({
  workspaceId: z.string().cuid(),
  name: z.string().trim().min(1).max(64),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use hex like #94a3b8"),
});

export type CreateTagInput = z.infer<typeof createTagSchema>;
