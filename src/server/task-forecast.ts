import { differenceInCalendarDays, max, startOfDay, subDays } from "date-fns";
import { TaskStatus } from "@/generated/prisma/client";
import { prisma } from "@/server/db";

/** Baseline end for schedule: earlier of due vs estimate when both exist; else whichever is set. */
function baselineEndDate(
  dueDate: Date | null,
  estimatedEndDate: Date | null,
): Date | null {
  const d = dueDate !== null ? startOfDay(dueDate) : null;
  const e = estimatedEndDate !== null ? startOfDay(estimatedEndDate) : null;
  if (d !== null && e !== null) {
    return d.getTime() <= e.getTime() ? d : e;
  }
  return d ?? e;
}

/** Calendar days finished before due (0 if on-time or late). */
function earlyCalendarDays(dueDate: Date, completedAt: Date): number {
  return Math.max(
    0,
    differenceInCalendarDays(startOfDay(dueDate), startOfDay(completedAt)),
  );
}

/**
 * Recomputes `forecastEndDate` for all tasks in a project.
 * Pooled slack = sum of early days for DONE tasks with both `dueDate` and `completedAt`.
 * Open tasks: forecast = max(today, baselineEnd - slack); DONE tasks clear forecast.
 */
export async function recomputeProjectTaskForecasts(
  projectId: string,
): Promise<void> {
  const tasks = await prisma.task.findMany({
    where: { projectId },
    select: {
      id: true,
      status: true,
      dueDate: true,
      estimatedEndDate: true,
      completedAt: true,
    },
  });

  let projectSlack = 0;
  for (const t of tasks) {
    if (
      t.status === TaskStatus.DONE &&
      t.dueDate !== null &&
      t.completedAt !== null
    ) {
      projectSlack += earlyCalendarDays(t.dueDate, t.completedAt);
    }
  }

  const today = startOfDay(new Date());

  await prisma.$transaction(
    tasks.map((t) => {
      if (t.status === TaskStatus.DONE) {
        return prisma.task.update({
          where: { id: t.id },
          data: { forecastEndDate: null },
        });
      }

      const baseline = baselineEndDate(t.dueDate, t.estimatedEndDate);
      if (baseline === null) {
        return prisma.task.update({
          where: { id: t.id },
          data: { forecastEndDate: null },
        });
      }

      const shifted = subDays(baseline, projectSlack);
      const forecastEndDate = max([today, shifted]);

      return prisma.task.update({
        where: { id: t.id },
        data: { forecastEndDate },
      });
    }),
  );
}
