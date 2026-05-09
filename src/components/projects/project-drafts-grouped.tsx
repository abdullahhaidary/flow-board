"use client";

import * as React from "react";
import { TaskStatus } from "@/generated/prisma/browser";
import { chunkByTaskGroupId } from "@/lib/group-items-by-task-group";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { TagOption } from "@/components/tasks/tag-picker";
import { DraftSubItemRow } from "@/components/tasks/draft-sub-item-row";
import type { DraftSubItemRowModel } from "@/components/tasks/draft-sub-item-row";

type GroupRow = Readonly<{ id: string; name: string; color: string }>;

type DraftVm = Readonly<{
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  groupId: string | null;
  position: number;
  group: Readonly<{ name: string; color: string }> | null;
  extraTags: ReadonlyArray<{
    readonly tag: { readonly id: string; readonly name: string; readonly color: string };
  }>;
  parentTask: Readonly<{
    id: string;
    title: string;
    tags: ReadonlyArray<{
      readonly tag: { readonly id: string; readonly name: string; readonly color: string };
    }>;
  }>;
}>;

export function ProjectDraftsGrouped(props: {
  readonly projectId: string;
  readonly groups: readonly GroupRow[];
  readonly workspaceTags: readonly TagOption[];
  readonly items: readonly DraftVm[];
}): React.ReactElement {
  const sorted = React.useMemo(
    () =>
      [...props.items].sort((a, b) => {
        const ga = a.groupId ?? "__";
        const gb = b.groupId ?? "__";
        if (ga !== gb) return ga.localeCompare(gb);
        return a.position - b.position;
      }),
    [props.items],
  );

  const sections = React.useMemo(
    () => chunkByTaskGroupId(sorted, props.groups),
    [sorted, props.groups],
  );

  const [collapsed, setCollapsed] = React.useState<ReadonlySet<string>>(
    () => new Set(),
  );

  function toggleSection(key: string): void {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const [busyId, setBusyId] = React.useState<string | null>(null);

  return (
    <div className="space-y-4">
      {sections.map((sec) => {
        const isCollapsed = collapsed.has(sec.key);
        return (
          <div key={sec.key} className="space-y-2">
            <button
              type="button"
              onClick={() => toggleSection(sec.key)}
              className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-sm font-semibold text-muted-foreground hover:bg-muted/80"
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" />
              )}
              {sec.color ? (
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: sec.color }}
                  aria-hidden
                />
              ) : null}
              <span>{sec.label}</span>
              <span className="ml-auto text-xs tabular-nums opacity-80">
                {sec.items.length}
              </span>
            </button>
            <ul
              className={cn("space-y-3 pl-1", isCollapsed && "hidden")}
            >
              {sec.items.map((item) => {
                const row: DraftSubItemRowModel = {
                  id: item.id,
                  title: item.title,
                  description: item.description,
                  status: item.status,
                  group: item.group,
                  extraTags: item.extraTags,
                };
                return (
                  <li
                    key={`${item.id}-${item.extraTags
                      .map((x) => x.tag.id)
                      .slice()
                      .sort()
                      .join(",")}`}
                  >
                    <DraftSubItemRow
                      projectId={props.projectId}
                      variant="draftsHub"
                      parentTask={item.parentTask}
                      item={row}
                      workspaceTags={props.workspaceTags}
                      busyId={busyId}
                      onSetBusy={setBusyId}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
