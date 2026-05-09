import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import {
  getProjectBurndown,
  getProjectCondition,
  getProjectWeakSpots,
} from "@/server/reports";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConditionBoard } from "@/components/projects/condition-board";
import { ConditionMiniBurndown } from "@/components/projects/condition-mini-burndown";
import { taskProfileHref } from "@/lib/task-profile-href";

export default async function ProjectConditionPage({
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

  const [condition, weakSpots, burndown] = await Promise.all([
    getProjectCondition(project.id),
    getProjectWeakSpots(project.id),
    getProjectBurndown(project.id, 14),
  ]);

  const tierBadge =
    condition.tier.kind === "green"
      ? "border-green-600/40 bg-green-500/10 text-green-700 dark:text-green-400"
      : condition.tier.kind === "amber"
        ? "border-amber-600/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
        : "border-destructive/40 bg-destructive/10 text-destructive";

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-lg font-semibold">Condition score</CardTitle>
            <Badge variant="outline" className={tierBadge}>
              {condition.tier.label}
            </Badge>
          </CardHeader>
          <CardContent>
            <ConditionBoard score={condition.score} />
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2">
          <Kpi title="Open" value={String(condition.openCount)} />
          <Kpi title="Overdue" value={String(condition.overdueCount)} />
          <Kpi title="Due in 3 days (not started)" value={String(condition.dueSoonCount)} />
          <Kpi title="Done last 7 days" value={String(condition.doneLast7)} />
          <Kpi
            title="Avg estimate drift"
            value={
              condition.avgEstimateDriftDays !== null
                ? `${condition.avgEstimateDriftDays.toFixed(1)} d`
                : "—"
            }
          />
          <Kpi title="Stale tasks" value={String(condition.staleCount)} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">What&apos;s hurting the score</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">
                Top overdue
              </h3>
              <ul className="space-y-2">
                {weakSpots.overdue.length === 0 ? (
                  <li className="text-sm text-muted-foreground">None</li>
                ) : (
                  weakSpots.overdue.map((t) => (
                    <li key={t.taskId}>
                      <Link
                        href={taskProfileHref(project.id, t.taskId)}
                        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {t.title}
                      </Link>
                      <span className="ml-2 text-xs text-muted-foreground">
                        due {format(new Date(t.sortDate), "PP")}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">
                Stale (no update {">"} 14d)
              </h3>
              <ul className="space-y-2">
                {weakSpots.stale.length === 0 ? (
                  <li className="text-sm text-muted-foreground">None</li>
                ) : (
                  weakSpots.stale.map((t) => (
                    <li key={t.taskId}>
                      <Link
                        href={taskProfileHref(project.id, t.taskId)}
                        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {t.title}
                      </Link>
                      <span className="ml-2 text-xs text-muted-foreground">
                        updated {format(new Date(t.sortDate), "PP")}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Burndown (14 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ConditionMiniBurndown points={burndown} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Kpi(props: { readonly title: string; readonly value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {props.title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{props.value}</p>
      </CardContent>
    </Card>
  );
}
