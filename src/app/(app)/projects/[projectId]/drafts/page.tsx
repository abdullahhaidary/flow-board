import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { ProjectDraftsGrouped } from "@/components/projects/project-drafts-grouped";

export default async function ProjectDraftsPage({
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
    select: {
      id: true,
      name: true,
      workspaceId: true,
    },
  });

  if (!project) {
    notFound();
  }

  const [drafts, taskGroups, workspaceTags] = await Promise.all([
    prisma.taskSubItem.findMany({
      where: { projectId: project.id, promotedTaskId: null },
      orderBy: [{ groupId: "asc" }, { position: "asc" }],
      include: {
        parentTask: {
          select: {
            id: true,
            title: true,
            tags: { include: { tag: true } },
          },
        },
        group: { select: { name: true, color: true } },
        extraTags: { include: { tag: true } },
      },
    }),
    prisma.taskGroup.findMany({
      where: { projectId: project.id },
      orderBy: { position: "asc" },
      select: { id: true, name: true, color: true },
    }),
    prisma.tag.findMany({
      where: { workspaceId: project.workspaceId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/projects/${projectId}`} className="gap-2">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to board
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Drafts</CardTitle>
          <CardDescription>
            Sub-todos not yet promoted to the board for{" "}
            <span className="font-medium text-foreground">{project.name}</span>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {drafts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No draft sub-items. Add them from a task profile under “Draft
              sub-todos”.
            </p>
          ) : (
            <ProjectDraftsGrouped
              projectId={projectId}
              groups={taskGroups}
              workspaceTags={workspaceTags}
              items={drafts.map((d) => ({
                id: d.id,
                title: d.title,
                description: d.description,
                status: d.status,
                groupId: d.groupId,
                position: d.position,
                group: d.group,
                extraTags: d.extraTags,
                parentTask: d.parentTask,
              }))}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
