import { notFound } from "next/navigation";
import Link from "next/link";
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

export default async function WorkspaceProjectReportPage({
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
    select: { id: true, name: true },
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
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">
          <Link href="/reports" className="text-primary underline-offset-4 hover:underline">
            Reports
          </Link>
          <span className="mx-2">/</span>
          <span>{project.name}</span>
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{project.name}</h1>
        <p className="text-muted-foreground">
          Same charts as the project Charts tab — deep link for reporting.
        </p>
      </div>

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
    </div>
  );
}
