"use client";

import * as React from "react";
import { gantt } from "dhtmlx-gantt";
import { updateTaskScheduleAction } from "@/server/actions/tasks";
import type { GanttTimeline } from "@/server/reports";

import "@/components/charts/excel-gantt.css";

export type ExcelGanttProps = Readonly<{
  projectId: string;
  data: GanttTimeline;
  height?: number;
}>;

type MutableGanttTask = {
  id: string;
  text: string;
  start_date: string;
  end_date: string;
  progress: number;
  parent: string | number;
  open: boolean;
  status: "TODO" | "IN_PROGRESS" | "DONE";
};

function toMutableTasks(data: GanttTimeline): MutableGanttTask[] {
  return data.tasks.map((task) => ({
    id: task.id,
    text: task.text,
    start_date: task.start_date,
    end_date: task.end_date,
    progress: task.progress,
    parent: task.parent,
    open: task.open,
    status: task.status,
  }));
}

function clampDate(date: Date, minDate: Date, maxDate: Date): Date {
  if (date < minDate) return minDate;
  if (date > maxDate) return maxDate;
  return date;
}

export function ExcelGantt(props: ExcelGanttProps): React.ReactElement {
  const mountRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!mountRef.current) return;

    const windowStart = new Date(props.data.windowStart);
    const windowEnd = new Date(props.data.windowEnd);

    gantt.config.readonly = false;
    gantt.config.autosize = false;
    gantt.config.drag_move = true;
    gantt.config.drag_resize = true;
    gantt.config.drag_progress = false;
    gantt.config.show_progress = true;
    gantt.config.row_height = 34;
    gantt.config.grid_width = 360;
    gantt.config.scale_height = 60;
    gantt.config.date_format = "%Y-%m-%d %H:%i:%s";
    gantt.config.start_date = windowStart;
    gantt.config.end_date = windowEnd;
    gantt.config.fit_tasks = false;
    gantt.config.open_tree_initially = true;
    gantt.config.order_branch = false;
    gantt.config.order_branch_free = false;
    gantt.plugins({
      marker: true,
      tooltip: true,
    });

    gantt.config.columns = [
      { name: "text", label: "Task", tree: true, width: "*" },
      { name: "start_date", label: "Start", align: "center", width: 90 },
      { name: "end_date", label: "End", align: "center", width: 90 },
      { name: "status", label: "Status", align: "center", width: 90 },
    ];

    gantt.config.scales = [
      { unit: "month", step: 1, format: "%F %Y" },
      { unit: "week", step: 1, format: "W%W" },
      { unit: "day", step: 1, format: "%d" },
    ];

    gantt.templates.timeline_cell_class = (_task, date) => {
      const day = date.getDay();
      return day === 0 || day === 6 ? "gantt-weekend" : "";
    };
    gantt.templates.task_class = (_start, _end, task) => {
      if (task.status === "DONE") return "gantt-task-done";
      if (task.status === "IN_PROGRESS") return "gantt-task-in-progress";
      return "gantt-task-todo";
    };

    const parsedTasks = toMutableTasks(props.data);
    gantt.init(mountRef.current);
    gantt.clearAll();
    gantt.parse({ data: parsedTasks });

    const dragEventId = gantt.attachEvent(
      "onAfterTaskDrag",
      async (taskIdValue) => {
        const taskId = String(taskIdValue);
        const task = gantt.getTask(taskId);
        const rawStart = new Date(task.start_date ?? windowStart);
        const rawEnd = new Date(task.end_date ?? rawStart);
        const safeStart = clampDate(rawStart, windowStart, windowEnd);
        const safeEnd = clampDate(rawEnd, safeStart, windowEnd);
        const result = await updateTaskScheduleAction({
          projectId: props.projectId,
          taskId,
          startDate: safeStart,
          endDate: safeEnd,
        });
        if (!result.ok) {
          gantt.clearAll();
          gantt.parse({ data: toMutableTasks(props.data) });
          return;
        }
        const existing = gantt.getTask(taskId);
        existing.start_date = safeStart;
        existing.end_date = safeEnd;
        gantt.updateTask(taskId);
      },
    );

    return () => {
      gantt.detachEvent(dragEventId);
      gantt.clearAll();
    };
  }, [props.data, props.projectId]);

  return (
    <div className="excel-gantt-shell">
      <div
        ref={mountRef}
        className="excel-gantt-root"
        style={{ height: props.height ?? 520 }}
      />
    </div>
  );
}
