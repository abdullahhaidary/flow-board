import Link from "next/link";
import { format, subDays } from "date-fns";
import { TaskStatus } from "@/generated/prisma/browser";
import { prisma } from "@/server/db";
import {
  requireSessionUser,
  resolveWorkspaceId,
} from "@/server/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { taskProfileHref } from "@/lib/task-profile-href";

export default async function DashboardPage() {
  const user = await requireSessionUser();
  const workspaceId = await resolveWorkspaceId(user.id);

  if (!workspaceId) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-border p-8 text-center">
        <h1 className="text-xl font-semibold">No workspace</h1>
        <p className="mt-2 text-muted-foreground">
          Join or create a workspace from settings.
        </p>
        <Button asChild className="mt-6">
          <Link href="/settings">Go to settings</Link>
        </Button>
      </div>
    );
  }

  const projectIds = await prisma.project.findMany({
    where: { workspaceId },
    select: { id: true },
  });
  const ids = projectIds.map((p) => p.id);
  const weekAgo = subDays(new Date(), 7);

  const [openTasks, overdue, doneWeek, myTasks, recentActivity] =
    await Promise.all([
      prisma.task.count({
        where: {
          projectId: { in: ids },
          status: { not: TaskStatus.DONE },
        },
      }),
      prisma.task.count({
        where: {
          projectId: { in: ids },
          status: { not: TaskStatus.DONE },
          dueDate: { lt: new Date() },
        },
      }),
      prisma.task.count({
        where: {
          projectId: { in: ids },
          status: TaskStatus.DONE,
          updatedAt: {
            gte: weekAgo,
          },
        },
      }),
      prisma.task.findMany({
        where: {
          projectId: { in: ids },
          assigneeId: user.id,
          status: { not: TaskStatus.DONE },
        },
        include: {
          project: { select: { id: true, name: true } },
        },
        orderBy: [{ dueDate: "asc" }],
        take: 8,
      }),
      prisma.activity.findMany({
        where: {
          projectId: { in: ids },
        },
        include: {
          actor: { select: { name: true } },
          project: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
    ]);

  const maxBar = Math.max(openTasks, overdue, doneWeek, 1);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview for your active workspace.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-border bg-gradient-to-br from-card to-indigo-50/50 dark:to-indigo-950/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Open tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">{openTasks}</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${(openTasks / maxBar) * 100}%` }}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-destructive">{overdue}</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-destructive/80"
                style={{ width: `${(overdue / maxBar) * 100}%` }}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Done (7 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-emerald-600 dark:text-emerald-400">
              {doneWeek}
            </p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${(doneWeek / maxBar) * 100}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>My upcoming tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {myTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing assigned — pick up a task from a project board.
              </p>
            ) : (
              myTasks.map((t) => (
                <Link
                  key={t.id}
                  href={taskProfileHref(t.project.id, t.id)}
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm transition-colors hover:bg-muted/60"
                >
                  <span className="font-medium">{t.title}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline">{t.project.name}</Badge>
                    {t.dueDate ? (
                      <span>{format(new Date(t.dueDate), "MMM d")}</span>
                    ) : (
                      <span>No due date</span>
                    )}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {recentActivity.length === 0 ? (
              <p className="text-muted-foreground">
                Activity will appear as your team works.
              </p>
            ) : (
              recentActivity.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                >
                  <p>
                    <span className="font-medium">{a.actor.name}</span>{" "}
                    <span className="text-muted-foreground">{a.type}</span>
                    {a.project ? (
                      <>
                        {" "}
                        in{" "}
                        <span className="font-medium">{a.project.name}</span>
                      </>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(a.createdAt), "PPp")}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
