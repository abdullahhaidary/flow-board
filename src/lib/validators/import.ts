import { z } from "zod";
import {
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/browser";

const hexColor = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex color like #6366f1");

export const importProjectPartSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  description: z.string().trim().max(5000).optional(),
  color: hexColor.optional(),
  dueDate: z.coerce.date().optional().nullable(),
  status: z.nativeEnum(ProjectStatus).optional(),
});

export type ImportProjectPart = z.infer<typeof importProjectPartSchema>;

export const importTagDeclSchema = z.object({
  name: z.string().trim().min(1).max(100),
  color: hexColor.optional(),
});

export type ImportTagDecl = z.infer<typeof importTagDeclSchema>;

export const importGroupDeclSchema = z.object({
  name: z.string().trim().min(1).max(100),
  color: hexColor.optional(),
});

export type ImportGroupDecl = z.infer<typeof importGroupDeclSchema>;

export const importCommentSchema = z.object({
  authorEmail: z.string().email().optional(),
  body: z.string().trim().min(1, "Comment body is required").max(10000),
  createdAt: z.coerce.date().optional(),
});

export type ImportComment = z.infer<typeof importCommentSchema>;

export const importTaskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(300),
  description: z.string().trim().max(10000).optional().nullable(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: z.coerce.date().optional().nullable(),
  estimatedEndDate: z.union([z.coerce.date(), z.null()]).optional(),
  startedAt: z.union([z.coerce.date(), z.null()]).optional(),
  completedAt: z.union([z.coerce.date(), z.null()]).optional(),
  group: z.string().trim().min(1).max(100).optional(),
  assigneeEmail: z.string().email().optional().nullable(),
  tags: z.array(z.string().trim().min(1)).optional(),
  comments: z.array(importCommentSchema).optional(),
});

export type ImportTask = z.infer<typeof importTaskSchema>;

export const projectImportSchema = z.object({
  version: z.literal(1),
  project: importProjectPartSchema.optional(),
  tags: z.array(importTagDeclSchema).optional(),
  groups: z.array(importGroupDeclSchema).optional(),
  tasks: z.array(importTaskSchema),
});

export type ProjectImportInput = z.infer<typeof projectImportSchema>;

/** Client/server: parse pasted JSON into unknown then validate. */
export function safeParseProjectImport(
  value: unknown,
): ReturnType<typeof projectImportSchema.safeParse> {
  return projectImportSchema.safeParse(value);
}

export type ImportSummary = Readonly<{
  readonly projectId: string;
  readonly tasksCreated: number;
  readonly tagsCreated: number;
  readonly groupsCreated: number;
  readonly commentsCreated: number;
  readonly membersAdded: number;
  readonly warnings: readonly string[];
}>;

export type ImportMode =
  | {
      readonly kind: "createNew";
      readonly payload: ProjectImportInput;
      readonly overrideName?: string;
    }
  | {
      readonly kind: "intoExisting";
      readonly projectId: string;
      readonly payload: ProjectImportInput;
      readonly renameTo?: string;
    };
