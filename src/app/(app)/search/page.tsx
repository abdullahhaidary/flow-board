import Link from "next/link";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { taskProfileHref } from "@/lib/task-profile-href";

export default async function SearchPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ q?: string }>;
}>) {
  const user = await requireSessionUser();
  const { q } = await searchParams;
  const term = q?.trim() ?? "";

  const empty = (
    <Card>
      <CardContent className="py-12 text-center text-muted-foreground">
        Enter at least 2 characters in the header search or append{" "}
        <code className="rounded bg-muted px-1">?q=</code> to the URL.
      </CardContent>
    </Card>
  );

  if (term.length < 2) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold">Search</h1>
        {empty}
      </div>
    );
  }

  const ws = await prisma.workspaceMember.findMany({
    where: { userId: user.id },
    select: { workspaceId: true },
  });
  const workspaceIds = ws.map((w) => w.workspaceId);

  const [projects, tasks] = await Promise.all([
    prisma.project.findMany({
      where: {
        workspaceId: { in: workspaceIds },
        OR: [{ name: { contains: term } }, { description: { contains: term } }],
      },
      take: 20,
      select: { id: true, name: true, color: true },
    }),
    prisma.task.findMany({
      where: {
        project: { workspaceId: { in: workspaceIds } },
        OR: [{ title: { contains: term } }, { description: { contains: term } }],
      },
      take: 25,
      select: {
        id: true,
        title: true,
        projectId: true,
        project: { select: { name: true } },
      },
    }),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Search results</h1>
        <p className="text-muted-foreground">
          For &quot;{term}&quot; — {projects.length} projects, {tasks.length}{" "}
          tasks
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Projects</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No matching projects.</p>
          ) : (
            projects.map((p) => (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 hover:bg-muted/60"
              >
                <span
                  className="h-8 w-2 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <span className="font-medium">{p.name}</span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Tasks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No matching tasks.</p>
          ) : (
            tasks.map((t) => (
              <Link
                key={t.id}
                href={taskProfileHref(t.projectId, t.id)}
                className="block rounded-lg border border-border px-3 py-2 hover:bg-muted/60"
              >
                <span className="font-medium">{t.title}</span>
                <p className="text-xs text-muted-foreground">
                  {t.project.name}
                </p>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
