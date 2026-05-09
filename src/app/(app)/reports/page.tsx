import Link from "next/link";
import { format } from "date-fns";
import { prisma } from "@/server/db";
import {
  requireSessionUser,
  resolveWorkspaceId,
} from "@/server/auth-context";
import {
  getWorkspaceAssigneeWorkload,
  getWorkspaceBurndown,
  getWorkspaceProjectsHealth,
  getWorkspaceVelocity,
} from "@/server/reports";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WorkspaceReportsCharts } from "@/components/reports/workspace-reports-charts";

export default async function WorkspaceReportsPage() {
  const user = await requireSessionUser();
  const workspaceId = await resolveWorkspaceId(user.id);

  if (!workspaceId) {
    return (
      <p className="text-muted-foreground">
        Select a workspace from the sidebar.
      </p>
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { name: true },
  });

  const [health, burndown, velocity, assignees] = await Promise.all([
    getWorkspaceProjectsHealth(workspaceId),
    getWorkspaceBurndown(workspaceId, 30),
    getWorkspaceVelocity(workspaceId, 8),
    getWorkspaceAssigneeWorkload(workspaceId),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">
          Workspace overview{workspace ? ` · ${workspace.name}` : ""}.
        </p>
      </div>

      <WorkspaceReportsCharts
        burndown={burndown}
        velocity={velocity}
        assignees={assignees}
      />

      <Card>
        <CardHeader>
          <CardTitle>Project health</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Open</TableHead>
                <TableHead>Overdue</TableHead>
                <TableHead>Last activity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {health.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    No projects in this workspace.
                  </TableCell>
                </TableRow>
              ) : (
                health.map((row) => (
                  <TableRow key={row.projectId}>
                    <TableCell>
                      <Link
                        href={`/reports/${row.projectId}`}
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {row.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          row.tier.kind === "green"
                            ? "border-green-600/40 bg-green-500/10 text-green-700 dark:text-green-400"
                            : row.tier.kind === "amber"
                              ? "border-amber-600/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : "border-destructive/40 bg-destructive/10 text-destructive"
                        }
                      >
                        {row.score}
                      </Badge>
                    </TableCell>
                    <TableCell>{row.openCount}</TableCell>
                    <TableCell>{row.overdueCount}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.lastActivityAt
                        ? format(new Date(row.lastActivityAt), "PPp")
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
