import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { taskProfileHref } from "@/lib/task-profile-href";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function ProjectListPage({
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

  const tasks = await prisma.task.findMany({
    where: { projectId: project.id },
    include: {
      assignee: { select: { name: true } },
      tags: { include: { tag: true } },
      group: { select: { name: true } },
    },
    orderBy: [{ status: "asc" }, { position: "asc" }],
  });

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>Est. end</TableHead>
              <TableHead>Forecast</TableHead>
              <TableHead>Assignee</TableHead>
              <TableHead>Tags</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((t) => (
              <TableRow key={t.id}>
                <TableCell>
                  <Link
                    href={taskProfileHref(projectId, t.id)}
                    className="font-medium text-primary hover:underline"
                  >
                    {t.title}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {t.group?.name ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{t.status}</Badge>
                </TableCell>
                <TableCell>{t.priority}</TableCell>
                <TableCell className="text-muted-foreground">
                  {t.dueDate
                    ? format(new Date(t.dueDate), "MMM d, yyyy")
                    : "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {t.estimatedEndDate
                    ? format(new Date(t.estimatedEndDate), "MMM d, yyyy")
                    : "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {t.forecastEndDate
                    ? format(new Date(t.forecastEndDate), "MMM d, yyyy")
                    : "—"}
                </TableCell>
                <TableCell>{t.assignee?.name ?? "—"}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {t.tags.map((tt) => (
                      <span
                        key={tt.tag.id}
                        className="rounded px-1.5 py-0.5 text-[10px]"
                        style={{
                          borderWidth: 1,
                          borderColor: tt.tag.color,
                          color: tt.tag.color,
                        }}
                      >
                        {tt.tag.name}
                      </span>
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
