import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import {
  getProjectActivityHeatmap,
  getProjectAssigneeWorkload,
  getProjectBurndown,
  getProjectEstimateAccuracy,
  getProjectGroupBreakdown,
  getProjectGanttTimeline,
  getProjectPriorityBreakdown,
  getProjectStatusBreakdown,
  getProjectVelocity,
} from "@/server/reports";
import { ProjectChartsGrid } from "@/components/projects/project-charts-grid";

export default async function ProjectChartsPage({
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

  const [
    status,
    priority,
    groups,
    assignees,
    burndown,
    velocity,
    estimates,
    activityHeatmap,
    gantt,
  ] = await Promise.all([
    getProjectStatusBreakdown(project.id),
    getProjectPriorityBreakdown(project.id),
    getProjectGroupBreakdown(project.id),
    getProjectAssigneeWorkload(project.id),
    getProjectBurndown(project.id, 30),
    getProjectVelocity(project.id, 8),
    getProjectEstimateAccuracy(project.id),
    getProjectActivityHeatmap(project.id, 84),
    getProjectGanttTimeline(project.id, 60),
  ]);

  return (
    <ProjectChartsGrid
      projectId={project.id}
      status={status}
      priority={priority}
      groups={groups}
      assignees={assignees}
      burndown={burndown}
      velocity={velocity}
      estimates={estimates}
      activityHeatmap={activityHeatmap}
      gantt={gantt}
    />
  );
}
