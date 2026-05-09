"use client";

import * as React from "react";
import { ActivityHeatmap } from "@/components/charts/activity-heatmap";
import { AssigneeWorkloadBar } from "@/components/charts/assignee-workload-bar";
import { BurndownLine } from "@/components/charts/burndown-line";
import { ChartCard } from "@/components/charts/chart-card";
import { ExcelGantt } from "@/components/charts/excel-gantt";
import { EstimateScatter } from "@/components/charts/estimate-scatter";
import { GroupStackedBar } from "@/components/charts/group-stacked-bar";
import { PriorityBar } from "@/components/charts/priority-bar";
import { StatusDonut } from "@/components/charts/status-donut";
import { VelocityArea } from "@/components/charts/velocity-area";
import type {
  ActivityHeatmapDay,
  AssigneeWorkloadRow,
  BurndownPoint,
  EstimateAccuracyRow,
  GanttTimeline as ProjectGanttTimeline,
  GroupBreakdownRow,
  StatusBreakdown,
  VelocityPoint,
} from "@/server/reports";
import type { TaskPriorityKey } from "@/lib/domain/task-priority";

export type ProjectChartsGridProps = Readonly<{
  projectId: string;
  status: StatusBreakdown;
  priority: Record<TaskPriorityKey, number>;
  groups: readonly GroupBreakdownRow[];
  assignees: readonly AssigneeWorkloadRow[];
  burndown: readonly BurndownPoint[];
  velocity: readonly VelocityPoint[];
  estimates: readonly EstimateAccuracyRow[];
  activityHeatmap: readonly ActivityHeatmapDay[];
  gantt: ProjectGanttTimeline;
}>;

export function ProjectChartsGrid(
  props: ProjectChartsGridProps,
): React.ReactElement {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <ChartCard
        title="Status"
        description="Tasks by column"
        helpText="Distribution of tasks across board columns."
      >
        <StatusDonut data={props.status} />
      </ChartCard>

      <ChartCard
        title="Priority"
        description="Count per priority level"
        helpText="All tasks in the project by priority."
      >
        <PriorityBar data={props.priority} />
      </ChartCard>

      <ChartCard
        title="Groups"
        description="Stacked status per group"
        helpText="How work is spread across task groups."
        className="md:col-span-2"
      >
        <GroupStackedBar rows={props.groups} />
      </ChartCard>

      <ChartCard
        title="Assignee workload"
        description="Open tasks per person"
        helpText="Only tasks in To do or In progress."
        className="md:col-span-2"
      >
        <AssigneeWorkloadBar rows={props.assignees} />
      </ChartCard>

      <ChartCard
        title="Burndown"
        description="Open tasks over time"
        helpText="Derived from created and completed dates."
      >
        <BurndownLine points={props.burndown} />
      </ChartCard>

      <ChartCard
        title="Velocity"
        description="Tasks completed per week"
        helpText="Based on completion timestamps."
      >
        <VelocityArea points={props.velocity} />
      </ChartCard>

      <ChartCard
        title="Estimate accuracy"
        description="Estimated end vs actual completion"
        helpText="Calendar-day delta for tasks with both dates."
        className="md:col-span-2"
      >
        {props.estimates.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No completed tasks with an estimated end date yet.
          </p>
        ) : (
          <EstimateScatter rows={props.estimates} />
        )}
      </ChartCard>

      <ChartCard
        title="Activity"
        description="Events per day"
        helpText="Project activity log density."
        className="md:col-span-2"
      >
        <ActivityHeatmap days={props.activityHeatmap} weeks={12} />
      </ChartCard>

      <ChartCard
        title="Timeline (Gantt style)"
        description="Editable project schedule"
        helpText="Drag or resize bars to update task start/end dates."
        className="md:col-span-2"
      >
        <ExcelGantt projectId={props.projectId} data={props.gantt} />
      </ChartCard>
    </div>
  );
}
