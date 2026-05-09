import { z } from "zod";
import { TaskPriority, TaskStatus } from "@/generated/prisma/browser";

/** Client + server: always `Date | null | undefined` (forms set via `new Date(...)`). */
const optionalDueDate = z.date().nullable().optional();
const optionalEstimatedEnd = z.date().nullable().optional();

export const createTaskSchema = z.object({
  projectId: z.string().cuid(),
  title: z.string().trim().min(1, "Title is required").max(300),
  description: z.string().trim().max(10000).optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: optionalDueDate,
  estimatedEndDate: optionalEstimatedEnd,
  groupId: z.string().cuid().optional().nullable(),
  assigneeId: z.string().cuid().optional().nullable(),
  tagIds: z.array(z.string().cuid()).optional(),
  /** Parent task in the same project (e.g. promoted sub-item). */
  parentTaskId: z.string().cuid().optional().nullable(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().max(10000).optional().nullable(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: optionalDueDate,
  estimatedEndDate: optionalEstimatedEnd,
  groupId: z.string().cuid().optional().nullable(),
  assigneeId: z.string().cuid().optional().nullable(),
  tagIds: z.array(z.string().cuid()).optional(),
});

export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const moveTaskSchema = z.object({
  taskId: z.string().cuid(),
  projectId: z.string().cuid(),
  status: z.nativeEnum(TaskStatus),
  /** Place after this task id within the target column (null = start) */
  afterTaskId: z.string().cuid().nullable(),
});

export type MoveTaskInput = z.infer<typeof moveTaskSchema>;

export const updateTaskScheduleSchema = z.object({
  projectId: z.string().cuid(),
  taskId: z.string().cuid(),
  startDate: z.date(),
  endDate: z.date(),
});

export type UpdateTaskScheduleInput = z.infer<typeof updateTaskScheduleSchema>;
