import { TaskStatus } from "@/generated/prisma/browser";

/** First-time entry into IN_PROGRESS / DONE — does not clear existing timestamps. */
export function statusTransitionDates(
  prevStatus: TaskStatus,
  nextStatus: TaskStatus,
  prevStartedAt: Date | null,
  prevCompletedAt: Date | null,
  now: Date,
): Readonly<{ readonly startedAt?: Date; readonly completedAt?: Date }> {
  if (prevStatus === nextStatus) {
    return {};
  }
  const out: { startedAt?: Date; completedAt?: Date } = {};
  if (nextStatus === TaskStatus.IN_PROGRESS && !prevStartedAt) {
    out.startedAt = now;
  }
  if (nextStatus === TaskStatus.DONE && !prevCompletedAt) {
    out.completedAt = now;
  }
  return out;
}

/** Values when creating a task with an initial status (no prior timestamps). */
export function initialStatusTimestamps(
  status: TaskStatus,
  now: Date,
): Readonly<{ readonly startedAt?: Date; readonly completedAt?: Date }> {
  const out: { startedAt?: Date; completedAt?: Date } = {};
  if (status === TaskStatus.IN_PROGRESS) {
    out.startedAt = now;
  }
  if (status === TaskStatus.DONE) {
    out.completedAt = now;
  }
  return out;
}
