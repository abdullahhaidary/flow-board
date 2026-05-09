import { z } from "zod";
import { ProjectStatus } from "@/generated/prisma/browser";

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  description: z.string().trim().max(5000).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex color like #6366f1")
    .optional(),
  dueDate: z.coerce.date().optional().nullable(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(5000).optional().nullable(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex color like #6366f1")
    .optional(),
  dueDate: z.coerce.date().optional().nullable(),
  status: z.nativeEnum(ProjectStatus).optional(),
});

export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
