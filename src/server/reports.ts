import { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import type { ActivityTypeKey } from "@/lib/domain/activity-type";
import { ACTIVITY_TYPE_KEYS } from "@/lib/domain/activity-type";
import type { TaskPriorityKey } from "@/lib/domain/task-priority";
import { TASK_PRIORITY_KEYS } from "@/lib/domain/task-priority";
import { prisma } from "@/server/db";
import {
  computeConditionScore,
  DUE_SOON_DAYS,
  STALE_DAYS_THRESHOLD,
  tierFromScore,
  type ConditionTier,
} from "@/lib/condition";
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfDay,
  endOfWeek,
  format,
  max,
  min,
  startOfDay,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";

/** Months of empty timeline shown before earliest task start (when tasks exist). */
export const GANTT_PADDING_MONTHS_BEFORE = 1;
/** Months of empty timeline shown after latest task due/end (when tasks exist). */
export const GANTT_PADDING_MONTHS_AFTER = 2;

export type StatusBreakdown = Readonly<{
  TODO: number;
  IN_PROGRESS: number;
  DONE: number;
}>;

export async function getProjectStatusBreakdown(
  projectId: string,
): Promise<StatusBreakdown> {
  const rows = await prisma.task.groupBy({
    by: ["status"],
    where: { projectId },
    _count: { _all: true },
  });
  const map = new Map<TaskStatus, number>();
  for (const r of rows) {
    map.set(r.status, r._count._all);
  }
  return {
    TODO: map.get(TaskStatus.TODO) ?? 0,
    IN_PROGRESS: map.get(TaskStatus.IN_PROGRESS) ?? 0,
    DONE: map.get(TaskStatus.DONE) ?? 0,
  };
}

export async function getProjectPriorityBreakdown(
  projectId: string,
): Promise<Record<TaskPriorityKey, number>> {
  const rows = await prisma.task.groupBy({
    by: ["priority"],
    where: { projectId },
    _count: { _all: true },
  });
  const map = new Map<TaskPriority, number>();
  for (const r of rows) {
    map.set(r.priority, r._count._all);
  }
  const out = {} as Record<TaskPriorityKey, number>;
  for (const p of TASK_PRIORITY_KEYS) {
    out[p] = map.get(p as TaskPriority) ?? 0;
  }
  return out;
}

export type GroupBreakdownRow = Readonly<{
  groupId: string | null;
  name: string;
  color?: string;
  counts: StatusBreakdown;
}>;

export async function getProjectGroupBreakdown(
  projectId: string,
): Promise<readonly GroupBreakdownRow[]> {
  const groups = await prisma.taskGroup.findMany({
    where: { projectId },
    select: {
      id: true,
      name: true,
      color: true,
      tasks: { select: { status: true } },
    },
    orderBy: { position: "asc" },
  });

  const ungroupedTasks = await prisma.task.findMany({
    where: { projectId, groupId: null },
    select: { status: true },
  });

  function countStatuses(
    statuses: ReadonlyArray<{ status: TaskStatus }>,
  ): StatusBreakdown {
    let TODO = 0;
    let IN_PROGRESS = 0;
    let DONE = 0;
    for (const t of statuses) {
      if (t.status === TaskStatus.TODO) TODO += 1;
      else if (t.status === TaskStatus.IN_PROGRESS) IN_PROGRESS += 1;
      else DONE += 1;
    }
    return { TODO, IN_PROGRESS, DONE };
  }

  const rows: GroupBreakdownRow[] = groups.map((g) => ({
    groupId: g.id,
    name: g.name,
    color: g.color,
    counts: countStatuses(g.tasks),
  }));

  if (ungroupedTasks.length > 0) {
    rows.push({
      groupId: null,
      name: "Ungrouped",
      counts: countStatuses(ungroupedTasks),
    });
  }

  return rows;
}

export type AssigneeWorkloadRow = Readonly<{
  userId: string | null;
  name: string;
  open: number;
}>;

export async function getProjectAssigneeWorkload(
  projectId: string,
): Promise<readonly AssigneeWorkloadRow[]> {
  const tasks = await prisma.task.findMany({
    where: {
      projectId,
      status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
    },
    select: {
      assigneeId: true,
      assignee: { select: { id: true, name: true } },
    },
  });

  const buckets = new Map<
    string | null,
    { readonly name: string; open: number }
  >();

  for (const t of tasks) {
    const key = t.assigneeId;
    const name = t.assignee?.name ?? "Unassigned";
    const prev = buckets.get(key);
    if (prev) {
      buckets.set(key, { name: prev.name, open: prev.open + 1 });
    } else {
      buckets.set(key, { name, open: 1 });
    }
  }

  return [...buckets.entries()]
    .map(([userId, v]) => ({
      userId,
      name: v.name,
      open: v.open,
    }))
    .sort((a, b) => b.open - a.open);
}

export type BurndownPoint = Readonly<{
  date: string;
  openCount: number;
}>;

/** Open tasks at end of each day from createdAt/completedAt (deleted tasks are omitted). */
export async function getProjectBurndown(
  projectId: string,
  days = 30,
): Promise<readonly BurndownPoint[]> {
  const tasks = await prisma.task.findMany({
    where: { projectId },
    select: { createdAt: true, completedAt: true },
  });

  const today = startOfDay(new Date());
  const start = subDays(today, days - 1);
  const interval = eachDayOfInterval({ start, end: today });

  const points: BurndownPoint[] = [];
  for (const day of interval) {
    const dayEnd = endOfDay(day);
    const openCount = tasks.filter(
      (t) =>
        t.createdAt <= dayEnd &&
        (t.completedAt === null || t.completedAt > dayEnd),
    ).length;
    points.push({
      date: format(day, "yyyy-MM-dd"),
      openCount,
    });
  }
  return points;
}

export type VelocityPoint = Readonly<{
  weekStart: string;
  completed: number;
}>;

export async function getProjectVelocity(
  projectId: string,
  weeks = 8,
): Promise<readonly VelocityPoint[]> {
  const now = new Date();
  const endWeekStart = startOfWeek(now, { weekStartsOn: 1 });

  const result: VelocityPoint[] = [];
  for (let i = 0; i < weeks; i++) {
    const ws = subDays(endWeekStart, (weeks - 1 - i) * 7);
    const weekStart = startOfWeek(ws, { weekStartsOn: 1 });
    const we = endOfWeek(weekStart, { weekStartsOn: 1 });
    const completed = await prisma.task.count({
      where: {
        projectId,
        completedAt: {
          gte: weekStart,
          lte: we,
        },
      },
    });
    result.push({
      weekStart: format(weekStart, "yyyy-MM-dd"),
      completed,
    });
  }
  return result;
}

export type EstimateAccuracyRow = Readonly<{
  taskId: string;
  title: string;
  estimatedEndDate: string;
  completedAt: string;
  deltaDays: number;
}>;

export async function getProjectEstimateAccuracy(
  projectId: string,
): Promise<readonly EstimateAccuracyRow[]> {
  const tasks = await prisma.task.findMany({
    where: {
      projectId,
      estimatedEndDate: { not: null },
      completedAt: { not: null },
    },
    select: {
      id: true,
      title: true,
      estimatedEndDate: true,
      completedAt: true,
    },
  });

  return tasks.map((t) => ({
    taskId: t.id,
    title: t.title,
    estimatedEndDate: t.estimatedEndDate!.toISOString(),
    completedAt: t.completedAt!.toISOString(),
    deltaDays: differenceInCalendarDays(t.completedAt!, t.estimatedEndDate!),
  }));
}

export type ActivityHeatmapDay = Readonly<{
  date: string;
  count: number;
}>;

export async function getProjectActivityHeatmap(
  projectId: string,
  days = 84,
): Promise<readonly ActivityHeatmapDay[]> {
  const since = startOfDay(subDays(new Date(), days - 1));
  const rows = await prisma.activity.findMany({
    where: {
      projectId,
      createdAt: { gte: since },
    },
    select: { createdAt: true },
  });

  const counts = new Map<string, number>();
  for (const r of rows) {
    const key = format(startOfDay(r.createdAt), "yyyy-MM-dd");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const end = startOfDay(new Date());
  const interval = eachDayOfInterval({ start: since, end });
  return interval.map((day) => ({
    date: format(day, "yyyy-MM-dd"),
    count: counts.get(format(day, "yyyy-MM-dd")) ?? 0,
  }));
}

export type ProjectCondition = Readonly<{
  score: number;
  tier: ConditionTier;
  openCount: number;
  overdueCount: number;
  dueSoonCount: number;
  doneLast7: number;
  avgEstimateDriftDays: number | null;
  staleCount: number;
  updatedAt: string;
}>;

export async function getProjectCondition(
  projectId: string,
): Promise<ProjectCondition> {
  const now = new Date();
  const startToday = startOfDay(now);
  const sevenAgo = subDays(now, 7);
  const staleCutoff = subDays(now, STALE_DAYS_THRESHOLD);
  const dueSoonEnd = endOfDay(addDays(startToday, DUE_SOON_DAYS));

  const [
    openCount,
    overdueCount,
    dueSoonCount,
    doneLast7,
    staleCount,
    driftTasks,
  ] = await Promise.all([
    prisma.task.count({
      where: { projectId, status: { not: TaskStatus.DONE } },
    }),
    prisma.task.count({
      where: {
        projectId,
        status: { not: TaskStatus.DONE },
        dueDate: { lt: startToday },
      },
    }),
    prisma.task.count({
      where: {
        projectId,
        status: TaskStatus.TODO,
        dueDate: { gte: startToday, lte: dueSoonEnd },
      },
    }),
    prisma.task.count({
      where: {
        projectId,
        completedAt: { gte: sevenAgo },
      },
    }),
    prisma.task.count({
      where: {
        projectId,
        status: { not: TaskStatus.DONE },
        updatedAt: { lt: staleCutoff },
      },
    }),
    prisma.task.findMany({
      where: {
        projectId,
        estimatedEndDate: { not: null },
        completedAt: { not: null },
      },
      select: {
        estimatedEndDate: true,
        completedAt: true,
      },
    }),
  ]);

  const drifts = driftTasks.map((t) =>
    Math.abs(differenceInCalendarDays(t.completedAt!, t.estimatedEndDate!)),
  );
  const avgEstimateDriftDays =
    drifts.length > 0
      ? drifts.reduce((a, b) => a + b, 0) / drifts.length
      : null;

  const score = computeConditionScore({
    overdueCount: overdueCount,
    staleCount,
    dueSoonNotStartedCount: dueSoonCount,
    doneLast7Count: doneLast7,
  });

  return {
    score,
    tier: tierFromScore(score),
    openCount,
    overdueCount,
    dueSoonCount,
    doneLast7,
    avgEstimateDriftDays,
    staleCount,
    updatedAt: now.toISOString(),
  };
}

export type WeakSpotTask = Readonly<{
  taskId: string;
  title: string;
  sortDate: string;
}>;

export async function getProjectWeakSpots(
  projectId: string,
): Promise<
  Readonly<{
    overdue: readonly WeakSpotTask[];
    stale: readonly WeakSpotTask[];
  }>
> {
  const [overdueTasks, staleTasks] = await Promise.all([
    prisma.task.findMany({
      where: {
        projectId,
        status: { not: TaskStatus.DONE },
        dueDate: { lt: startOfDay(new Date()) },
      },
      select: { id: true, title: true, dueDate: true },
      orderBy: { dueDate: "asc" },
      take: 5,
    }),
    prisma.task.findMany({
      where: {
        projectId,
        status: { not: TaskStatus.DONE },
        updatedAt: {
          lt: subDays(new Date(), STALE_DAYS_THRESHOLD),
        },
      },
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: "asc" },
      take: 5,
    }),
  ]);

  return {
    overdue: overdueTasks.map((t) => ({
      taskId: t.id,
      title: t.title,
      sortDate: t.dueDate!.toISOString(),
    })),
    stale: staleTasks.map((t) => ({
      taskId: t.id,
      title: t.title,
      sortDate: t.updatedAt.toISOString(),
    })),
  };
}

export type WorkspaceProjectHealth = ProjectCondition &
  Readonly<{
    projectId: string;
    name: string;
    lastActivityAt: string | null;
  }>;

export async function getWorkspaceProjectsHealth(
  workspaceId: string,
): Promise<readonly WorkspaceProjectHealth[]> {
  const projects = await prisma.project.findMany({
    where: { workspaceId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const results: WorkspaceProjectHealth[] = [];
  for (const p of projects) {
    const [cond, lastAct] = await Promise.all([
      getProjectCondition(p.id),
      prisma.activity.findFirst({
        where: { projectId: p.id },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
    ]);
    results.push({
      projectId: p.id,
      name: p.name,
      ...cond,
      lastActivityAt: lastAct?.createdAt.toISOString() ?? null,
    });
  }
  return results;
}

export async function getWorkspaceBurndown(
  workspaceId: string,
  days = 30,
): Promise<readonly BurndownPoint[]> {
  const projects = await prisma.project.findMany({
    where: { workspaceId },
    select: { id: true },
  });
  const allPoints = await Promise.all(
    projects.map((p) => getProjectBurndown(p.id, days)),
  );
  if (allPoints.length === 0) {
    const today = startOfDay(new Date());
    const start = subDays(today, days - 1);
    return eachDayOfInterval({ start, end: today }).map((day) => ({
      date: format(day, "yyyy-MM-dd"),
      openCount: 0,
    }));
  }
  const byDate = new Map<string, number>();
  for (const series of allPoints) {
    for (const pt of series) {
      byDate.set(pt.date, (byDate.get(pt.date) ?? 0) + pt.openCount);
    }
  }
  return [...byDate.entries()]
    .map(([date, openCount]) => ({ date, openCount }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function getWorkspaceVelocity(
  workspaceId: string,
  weeks = 8,
): Promise<readonly VelocityPoint[]> {
  const projects = await prisma.project.findMany({
    where: { workspaceId },
    select: { id: true },
  });
  if (projects.length === 0) {
    const now = new Date();
    const endWeekStart = startOfWeek(now, { weekStartsOn: 1 });
    return Array.from({ length: weeks }, (_, i) => ({
      weekStart: format(
        startOfWeek(subDays(endWeekStart, (weeks - 1 - i) * 7), {
          weekStartsOn: 1,
        }),
        "yyyy-MM-dd",
      ),
      completed: 0,
    }));
  }
  const series = await Promise.all(
    projects.map((p) => getProjectVelocity(p.id, weeks)),
  );
  const merged: VelocityPoint[] = [];
  for (let w = 0; w < weeks; w++) {
    let sum = 0;
    for (const s of series) {
      sum += s[w]?.completed ?? 0;
    }
    merged.push({
      weekStart: series[0]![w]!.weekStart,
      completed: sum,
    });
  }
  return merged;
}

export async function getWorkspaceAssigneeWorkload(
  workspaceId: string,
): Promise<readonly AssigneeWorkloadRow[]> {
  const tasks = await prisma.task.findMany({
    where: {
      project: { workspaceId },
      status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
    },
    select: {
      assigneeId: true,
      assignee: { select: { id: true, name: true } },
    },
  });

  const buckets = new Map<
    string | null,
    { readonly name: string; open: number }
  >();

  for (const t of tasks) {
    const key = t.assigneeId;
    const name = t.assignee?.name ?? "Unassigned";
    const prev = buckets.get(key);
    if (prev) {
      buckets.set(key, { name: prev.name, open: prev.open + 1 });
    } else {
      buckets.set(key, { name, open: 1 });
    }
  }

  return [...buckets.entries()]
    .map(([userId, v]) => ({
      userId,
      name: v.name,
      open: v.open,
    }))
    .sort((a, b) => b.open - a.open);
}

export async function getProjectActivityTypeCounts(
  projectId: string,
): Promise<Record<ActivityTypeKey, number>> {
  const rows = await prisma.activity.groupBy({
    by: ["type"],
    where: { projectId },
    _count: { _all: true },
  });
  const out = {} as Record<ActivityTypeKey, number>;
  for (const t of ACTIVITY_TYPE_KEYS) {
    out[t] = 0;
  }
  for (const r of rows) {
    out[r.type as ActivityTypeKey] = r._count._all;
  }
  return out;
}

export type DueDensityMaps = Readonly<{
  dueByDay: Readonly<Record<string, number>>;
  estimateByDay: Readonly<Record<string, number>>;
}>;

export async function getProjectDueDateDensity(
  projectId: string,
  weeks = 12,
): Promise<DueDensityMaps> {
  const windowStart = startOfDay(subDays(new Date(), weeks * 7));
  const tasks = await prisma.task.findMany({
    where: {
      projectId,
      OR: [{ dueDate: { not: null } }, { estimatedEndDate: { not: null } }],
    },
    select: { dueDate: true, estimatedEndDate: true },
  });
  const dueByDay: Record<string, number> = {};
  const estimateByDay: Record<string, number> = {};
  for (const t of tasks) {
    if (t.dueDate && t.dueDate >= windowStart) {
      const k = format(startOfDay(t.dueDate), "yyyy-MM-dd");
      dueByDay[k] = (dueByDay[k] ?? 0) + 1;
    }
    if (t.estimatedEndDate && t.estimatedEndDate >= windowStart) {
      const k = format(startOfDay(t.estimatedEndDate), "yyyy-MM-dd");
      estimateByDay[k] = (estimateByDay[k] ?? 0) + 1;
    }
  }
  return { dueByDay, estimateByDay };
}

export type GanttTaskStatus = "TODO" | "IN_PROGRESS" | "DONE";

export type GanttTaskRow = Readonly<{
  id: string;
  text: string;
  start_date: string;
  end_date: string;
  progress: number;
  parent: string | number;
  open: boolean;
  status: GanttTaskStatus;
}>;

export type GanttTimeline = Readonly<{
  windowStart: string;
  windowEnd: string;
  tasks: readonly GanttTaskRow[];
}>;

export async function getProjectGanttTimeline(
  projectId: string,
  days = 60,
): Promise<GanttTimeline> {
  const now = new Date();

  const rows = await prisma.task.findMany({
    where: {
      projectId,
      OR: [
        { startedAt: { not: null } },
        { dueDate: { not: null } },
        { estimatedEndDate: { not: null } },
        { AND: [{ status: TaskStatus.DONE }, { completedAt: { not: null } }] },
      ],
    },
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      startedAt: true,
      dueDate: true,
      estimatedEndDate: true,
      completedAt: true,
    },
    orderBy: [{ startedAt: "asc" }, { title: "asc" }],
  });

  const tasks: GanttTaskRow[] = rows.flatMap((row) => {
    const rawEnd =
      row.dueDate ??
      row.estimatedEndDate ??
      (row.status === TaskStatus.DONE ? row.completedAt : null);

    if (rawEnd === null) {
      return [];
    }

    const endCandidate = startOfDay(rawEnd);

    /** Explicit `startedAt`, else derive from creation so future TODO-only tasks appear. */
    const startFromSchedule =
      row.startedAt !== null ? startOfDay(row.startedAt) : null;
    const startFromFallback = startOfDay(row.createdAt);
    let start = startFromSchedule ?? startFromFallback;
    if (start > endCandidate) {
      start = endCandidate;
    }

    const end = endCandidate >= start ? endCandidate : start;

    return [
      {
        id: row.id,
        text: row.title,
        parent: 0,
        open: true,
        progress:
          row.status === TaskStatus.DONE
            ? 1
            : row.status === TaskStatus.IN_PROGRESS
              ? 0.55
              : 0.15,
        status: row.status,
        start_date: start.toISOString(),
        end_date: end.toISOString(),
      },
    ];
  });

  if (tasks.length === 0) {
    const windowStart = startOfDay(subDays(now, days - 1));
    const windowEnd = endOfDay(startOfDay(now));
    return {
      windowStart: windowStart.toISOString(),
      windowEnd: windowEnd.toISOString(),
      tasks,
    };
  }

  const taskStarts = tasks.map((t) => startOfDay(new Date(t.start_date)));
  const taskEnds = tasks.map((t) => startOfDay(new Date(t.end_date)));

  const processStart = min(taskStarts);
  const lastDue = max(taskEnds);

  const windowStart = startOfDay(subMonths(processStart, GANTT_PADDING_MONTHS_BEFORE));
  const windowEnd = endOfDay(addMonths(lastDue, GANTT_PADDING_MONTHS_AFTER));

  return {
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
    tasks,
  };
}
