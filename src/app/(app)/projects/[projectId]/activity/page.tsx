import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import {
  getProjectActivityHeatmap,
  getProjectActivityTypeCounts,
} from "@/server/reports";
import {
  ProjectActivityView,
  type ActivityTimelineRow,
} from "@/components/projects/project-activity-view";

export default async function ProjectActivityPage({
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

  const [heatmapDays, typeCounts, rows] = await Promise.all([
    getProjectActivityHeatmap(project.id, 84),
    getProjectActivityTypeCounts(project.id),
    prisma.activity.findMany({
      where: { projectId: project.id },
      include: {
        actor: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  const activities: ActivityTimelineRow[] = rows.map((a) => ({
    id: a.id,
    type: a.type,
    createdAt: a.createdAt.toISOString(),
    actorName: a.actor.name,
    taskId: a.taskId,
  }));

  return (
    <ProjectActivityView
      projectId={project.id}
      heatmapDays={heatmapDays}
      typeCounts={typeCounts}
      activities={activities}
    />
  );
}
