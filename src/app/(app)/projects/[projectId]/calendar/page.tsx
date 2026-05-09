import { notFound } from "next/navigation";
import { format } from "date-fns";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import { getProjectDueDateDensity } from "@/server/reports";
import {
  type CalendarTaskDot,
} from "@/components/calendar/month-calendar";
import { ProjectCalendarView } from "@/components/calendar/project-calendar-view";

export default async function ProjectCalendarPage({
  params,
}: Readonly<{
  params: Promise<{ projectId: string }>;
}>) {
  const { projectId } = await params;
  const user = await requireSessionUser();

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      workspace: { members: { some: { userId: user.id } } },
    },
    select: { id: true },
  });

  if (!project) notFound();

  const [tasks, density] = await Promise.all([
    prisma.task.findMany({
      where: {
        projectId: project.id,
        dueDate: { not: null },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        projectId: true,
      },
    }),
    getProjectDueDateDensity(project.id, 12),
  ]);

  const tasksByDay: Record<string, CalendarTaskDot[]> = {};

  for (const t of tasks) {
    if (!t.dueDate) continue;
    const key = format(new Date(t.dueDate), "yyyy-MM-dd");
    const list = tasksByDay[key] ?? [];
    list.push({
      id: t.id,
      title: t.title,
      projectId: t.projectId,
    });
    tasksByDay[key] = list;
  }

  return (
    <ProjectCalendarView
      tasksByDay={tasksByDay}
      density={density}
    />
  );
}
