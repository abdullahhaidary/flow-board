"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TaskStatus } from "@/generated/prisma/browser";
import { toast } from "sonner";
import {
  promoteTaskSubItemAction,
  updateTaskSubItemAction,
} from "@/server/actions/task-sub-items";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TagOption } from "@/components/tasks/tag-picker";
import { TagPicker } from "@/components/tasks/tag-picker";
import { taskProfileHref } from "@/lib/task-profile-href";
import { cn } from "@/lib/utils";

export type DraftSubItemTagChip = Readonly<{
  id: string;
  name: string;
  color: string;
}>;

export type DraftSubItemRowModel = Readonly<{
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  group: Readonly<{ name: string; color: string }> | null;
  extraTags: ReadonlyArray<{ readonly tag: DraftSubItemTagChip }>;
}>;

/** Single draft sub-item: status, promote, optional extra tags, parent tag display. */
export function DraftSubItemRow(props: {
  readonly projectId: string;
  readonly variant: "profile" | "draftsHub";
  readonly parentTask: Readonly<{
    id: string;
    title: string;
    tags: ReadonlyArray<{ readonly tag: DraftSubItemTagChip }>;
  }>;
  readonly item: DraftSubItemRowModel;
  readonly workspaceTags: readonly TagOption[];
  readonly busyId: string | null;
  readonly onSetBusy: (id: string | null) => void;
}): React.ReactElement {
  const router = useRouter();
  const parentTagIds = React.useMemo(
    () => new Set(props.parentTask.tags.map((t) => t.tag.id)),
    [props.parentTask.tags],
  );

  const serverExtraIds = props.item.extraTags.map((x) => x.tag.id);

  const [extraTagIds, setExtraTagIds] =
    React.useState<string[]>(serverExtraIds);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );

  /** List item `key` should include serialized server extras so remount picks up refresh. */
  function schedulePersist(next: string[]): void {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void (async () => {
        props.onSetBusy(props.item.id);
        const res = await updateTaskSubItemAction(props.item.id, {
          additionalTagIds: next,
        });
        props.onSetBusy(null);
        if (!res.ok) {
          toast.error(res.error);
          setExtraTagIds(serverExtraIds);
          return;
        }
        router.refresh();
      })();
    }, 350);
  }

  async function onStatusChange(status: TaskStatus) {
    props.onSetBusy(props.item.id);
    const res = await updateTaskSubItemAction(props.item.id, { status });
    props.onSetBusy(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  async function onPromote() {
    props.onSetBusy(props.item.id);
    const res = await promoteTaskSubItemAction({ subItemId: props.item.id });
    props.onSetBusy(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Created task on the board");
    router.refresh();
  }

  const isBusy = props.busyId === props.item.id;

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card p-3 shadow-sm",
        props.variant === "draftsHub" && "space-y-2",
      )}
    >
      {props.variant === "draftsHub" ? (
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Parent task
          </p>
          <Link
            href={taskProfileHref(props.projectId, props.parentTask.id)}
            className="text-sm font-medium text-primary hover:underline"
          >
            {props.parentTask.title}
          </Link>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Parent task tags (included on promote):{" "}
          {props.parentTask.tags.length === 0 ? (
            <span>none</span>
          ) : (
            <span className="inline-flex flex-wrap gap-1 align-middle">
              {props.parentTask.tags.map((t) => (
                <Badge
                  key={t.tag.id}
                  variant="outline"
                  className="text-[10px] font-normal opacity-80"
                  style={{ borderColor: t.tag.color, color: t.tag.color }}
                >
                  {t.tag.name}
                </Badge>
              ))}
            </span>
          )}
        </p>
      )}

      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="font-medium leading-snug">{props.item.title}</p>
          {props.item.description ? (
            <p className="text-sm text-muted-foreground">
              {props.item.description}
            </p>
          ) : null}
          {props.item.group ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: props.item.group.color }}
                aria-hidden
              />
              {props.item.group.name}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Select
            value={props.item.status}
            onValueChange={(v) => void onStatusChange(v as TaskStatus)}
            disabled={isBusy}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODO">To do</SelectItem>
              <SelectItem value="IN_PROGRESS">In progress</SelectItem>
              <SelectItem value="DONE">Done</SelectItem>
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            disabled={isBusy}
            onClick={() => void onPromote()}
          >
            {isBusy ? "…" : "Confirm → task"}
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <span className="text-xs text-muted-foreground">Extra tags:</span>
        {props.item.extraTags.length === 0 ? (
          <span className="text-xs text-muted-foreground">none</span>
        ) : (
          props.item.extraTags.map((x) => (
            <Badge
              key={x.tag.id}
              variant="secondary"
              className="text-[10px]"
              style={{ borderColor: x.tag.color, color: x.tag.color }}
            >
              {x.tag.name}
            </Badge>
          ))
        )}
      </div>

      <div className="mt-3">
        <TagPicker
          tags={props.workspaceTags.filter((t) => !parentTagIds.has(t.id))}
          label="Additional tags (not already on parent)"
          value={extraTagIds}
          onChange={(ids) => {
            setExtraTagIds(ids);
            schedulePersist(ids);
          }}
        />
        {props.workspaceTags.every((t) => parentTagIds.has(t.id)) &&
        props.workspaceTags.length > 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            All workspace tags are on the parent task; add new tags there first
            or remove some parent tags to pick different extras.
          </p>
        ) : null}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        Promoting merges parent tags with extra tags onto the new task.{" "}
        <Link
          href={`/projects/${props.projectId}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          View board
        </Link>
      </p>
    </div>
  );
}
