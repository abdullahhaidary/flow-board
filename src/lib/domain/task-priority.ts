/** Mirrors `TaskPriority` in Prisma — keep in sync with schema. */

export type TaskPriorityKey = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export const TASK_PRIORITY_KEYS: readonly TaskPriorityKey[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
];
