import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { TaskProfileComments } from "@/components/tasks/task-profile-comments";
import { TaskProfileSubItems } from "@/components/tasks/task-profile-sub-items";
import { buildTaskProfileWhere } from "@/lib/task-profile-query";

function fmt(d: Date | null): string {
  if (!d) return "—";
  return format(d, "MMM d, yyyy");
}

export default async function TaskProfilePage({
  params,
}: Readonly<{
  params: Promise<{ projectId: string; taskId: string }>;
}>) {
  const { projectId, taskId } = await params;
  const user = await requireSessionUser();

  const task = await prisma.task.findFirst({
    where: buildTaskProfileWhere(taskId, projectId, user.id),
    include: {
      assignee: { select: { name: true } },
      group: { select: { name: true, color: true } },
      tags: { include: { tag: true } },
      createdBy: { select: { name: true } },
      project: { select: { workspaceId: true } },
    },
  });

  if (!task) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("task_profile_not_found", {
        taskId,
        projectId,
        userId: user.id,
      });
    }
    notFound();
  }

  const [comments, taskGroups, draftSubItems, workspaceTags] = await Promise.all([
    prisma.comment.findMany({
      where: { taskId },
      orderBy: { createdAt: "asc" },
      include: {
        author: { select: { name: true } },
        attachments: { select: { id: true, fileName: true } },
      },
    }),
    prisma.taskGroup.findMany({
      where: { projectId: task.projectId },
      orderBy: { position: "asc" },
      select: { id: true, name: true, color: true },
    }),
    prisma.taskSubItem.findMany({
      where: { parentTaskId: taskId, promotedTaskId: null },
      orderBy: [{ groupId: "asc" }, { position: "asc" }],
      include: {
        group: { select: { name: true, color: true } },
        extraTags: { include: { tag: true } },
      },
    }),
    prisma.tag.findMany({
      where: { workspaceId: task.project.workspaceId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    }),
  ]);

  const boardHref = `/projects/${projectId}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href={boardHref} className="gap-2">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to board
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="text-2xl leading-tight">
                {task.title}
              </CardTitle>
              <CardDescription>Task in this project</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{task.status}</Badge>
              <Badge variant="secondary">{task.priority}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {task.description ? (
            <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm leading-relaxed text-foreground">
              {task.description}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No description.</p>
          )}

          <Separator />

          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Due
              </dt>
              <dd className="mt-1 text-sm">{fmt(task.dueDate)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Estimated end
              </dt>
              <dd className="mt-1 text-sm">{fmt(task.estimatedEndDate)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Forecast end
              </dt>
              <dd className="mt-1 text-sm">{fmt(task.forecastEndDate)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Started
              </dt>
              <dd className="mt-1 text-sm">{fmt(task.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Completed
              </dt>
              <dd className="mt-1 text-sm">{fmt(task.completedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Assignee
              </dt>
              <dd className="mt-1 text-sm">
                {task.assignee?.name ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Group
              </dt>
              <dd className="mt-1 flex items-center gap-2 text-sm">
                {task.group ? (
                  <>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: task.group.color }}
                      aria-hidden
                    />
                    {task.group.name}
                  </>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Tags
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {task.tags.length === 0 ? (
                  <span className="text-sm text-muted-foreground">—</span>
                ) : (
                  task.tags.map((tt) => (
                    <Badge
                      key={tt.tag.id}
                      variant="secondary"
                      className="text-xs"
                      style={{
                        borderColor: tt.tag.color,
                        color: tt.tag.color,
                      }}
                    >
                      {tt.tag.name}
                    </Badge>
                  ))
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Created by
              </dt>
              <dd className="mt-1 text-sm">{task.createdBy.name}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Created
              </dt>
              <dd className="mt-1 text-sm">
                {format(task.createdAt, "MMM d, yyyy")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Last updated
              </dt>
              <dd className="mt-1 text-sm">
                {format(task.updatedAt, "MMM d, yyyy")}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <TaskProfileComments
        projectId={projectId}
        taskId={taskId}
        initialComments={comments.map((c) => ({
          id: c.id,
          content: c.content,
          createdAt: c.createdAt.toISOString(),
          author: c.author,
          attachments: c.attachments,
        }))}
      />

      <TaskProfileSubItems
        projectId={projectId}
        parentTaskId={taskId}
        parentTask={{
          title: task.title,
          tags: task.tags,
        }}
        workspaceTags={workspaceTags}
        groups={taskGroups}
        initialItems={draftSubItems.map((d) => ({
          id: d.id,
          title: d.title,
          description: d.description,
          status: d.status,
          groupId: d.groupId,
          position: d.position,
          group: d.group,
          extraTags: d.extraTags,
        }))}
      />
    </div>
  );
}
