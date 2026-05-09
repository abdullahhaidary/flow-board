"use client";

import * as React from "react";
import { AssigneeWorkloadBar } from "@/components/charts/assignee-workload-bar";
import { BurndownLine } from "@/components/charts/burndown-line";
import { ChartCard } from "@/components/charts/chart-card";
import { VelocityArea } from "@/components/charts/velocity-area";
import type {
  AssigneeWorkloadRow,
  BurndownPoint,
  VelocityPoint,
} from "@/server/reports";

export type WorkspaceReportsChartsProps = Readonly<{
  burndown: readonly BurndownPoint[];
  velocity: readonly VelocityPoint[];
  assignees: readonly AssigneeWorkloadRow[];
}>;

export function WorkspaceReportsCharts(
  props: WorkspaceReportsChartsProps,
): React.ReactElement {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <ChartCard
        title="Workspace burndown"
        description="Sum of open tasks across projects"
      >
        <BurndownLine points={props.burndown} />
      </ChartCard>
      <ChartCard
        title="Workspace velocity"
        description="Completions per week (all projects)"
      >
        <VelocityArea points={props.velocity} />
      </ChartCard>
      <ChartCard
        title="Assignee workload"
        description="Open tasks across the workspace"
        className="md:col-span-2"
      >
        <AssigneeWorkloadBar rows={props.assignees} />
      </ChartCard>
    </div>
  );
}
