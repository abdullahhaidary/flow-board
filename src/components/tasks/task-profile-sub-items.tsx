"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { TaskStatus } from "@/generated/prisma/browser";
import { toast } from "sonner";
import { createTaskSubItemAction } from "@/server/actions/task-sub-items";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { chunkByTaskGroupId } from "@/lib/group-items-by-task-group";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import type { TagOption } from "@/components/tasks/tag-picker";
import { TagPicker } from "@/components/tasks/tag-picker";
import { DraftSubItemRow } from "@/components/tasks/draft-sub-item-row";

export type TaskProfileGroupRow = Readonly<{
  id: string;
  name: string;
  color: string;
}>;

export type TaskProfileSubItemRow = Readonly<{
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
}>;

export function TaskProfileSubItems(props: {
  readonly projectId: string;
  readonly parentTaskId: string;
  readonly parentTask: Readonly<{
    title: string;
    tags: ReadonlyArray<{
      readonly tag: { readonly id: string; readonly name: string; readonly color: string };
    }>;
  }>;
  readonly workspaceTags: readonly TagOption[];
  readonly groups: readonly TaskProfileGroupRow[];
  readonly initialItems: readonly TaskProfileSubItemRow[];
}): React.ReactElement {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [groupId, setGroupId] = React.useState<string | null>(null);
  const [additionalTagIds, setAdditionalTagIds] = React.useState<string[]>([]);
  const [showForm, setShowForm] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const parentTagIdSet = React.useMemo(
    () => new Set(props.parentTask.tags.map((t) => t.tag.id)),
    [props.parentTask.tags],
  );

  const sorted = React.useMemo(
    () =>
      [...props.initialItems].sort((a, b) => {
        const ga = a.groupId ?? "__";
        const gb = b.groupId ?? "__";
        if (ga !== gb) return ga.localeCompare(gb);
        return a.position - b.position;
      }),
    [props.initialItems],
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

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) {
      toast.error("Enter a title.");
      return;
    }
    setBusyId("__create__");
    const res = await createTaskSubItemAction({
      parentTaskId: props.parentTaskId,
      projectId: props.projectId,
      title: t,
      description: description.trim() || null,
      groupId,
      additionalTagIds:
        additionalTagIds.length > 0 ? additionalTagIds : undefined,
    });
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setTitle("");
    setDescription("");
    setGroupId(null);
    setAdditionalTagIds([]);
    setShowForm(false);
    toast.success("Sub-item added");
    router.refresh();
  }

  const parentForRow = React.useMemo(
    () => ({
      id: props.parentTaskId,
      title: props.parentTask.title,
      tags: props.parentTask.tags,
    }),
    [props.parentTaskId, props.parentTask.title, props.parentTask.tags],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-lg">Draft sub-todos</CardTitle>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setShowForm((s) => !s)}
        >
          <Plus className="mr-1 h-4 w-4" aria-hidden />
          Add sub-item
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {showForm ? (
          <form
            className="space-y-3 rounded-lg border border-border bg-muted/30 p-4"
            onSubmit={(e) => void onCreate(e)}
          >
            <p className="text-xs text-muted-foreground">
              Tags on the parent task are included automatically when you promote.
              {props.parentTask.tags.length > 0 ? (
                <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
                  {props.parentTask.tags.map((tt) => (
                    <Badge
                      key={tt.tag.id}
                      variant="outline"
                      className="text-[10px] font-normal"
                      style={{
                        borderColor: tt.tag.color,
                        color: tt.tag.color,
                      }}
                    >
                      {tt.tag.name}
                    </Badge>
                  ))}
                </span>
              ) : (
                <span className="ml-1">(none on parent)</span>
              )}
            </p>
            <div>
              <Label htmlFor="sub-title">Title</Label>
              <Input
                id="sub-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to happen?"
                disabled={busyId === "__create__"}
              />
            </div>
            <div>
              <Label htmlFor="sub-desc">Description (optional)</Label>
              <Textarea
                id="sub-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[72px]"
                disabled={busyId === "__create__"}
              />
            </div>
            <div>
              <Label>Group</Label>
              <Select
                value={groupId ?? "__none"}
                onValueChange={(v) => setGroupId(v === "__none" ? null : v)}
                disabled={busyId === "__create__"}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No group</SelectItem>
                  {props.groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <TagPicker
              tags={props.workspaceTags.filter((t) => !parentTagIdSet.has(t.id))}
              label="Additional tags only (optional)"
              value={additionalTagIds}
              onChange={setAdditionalTagIds}
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={busyId === "__create__"}>
                {busyId === "__create__" ? "Saving…" : "Save draft"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        <Separator />

        {props.initialItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No draft sub-items. Add steps here, then confirm to put them on the
            board as real tasks.
          </p>
        ) : (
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
                    className={cn(
                      "space-y-3 pl-1",
                      isCollapsed && "hidden",
                    )}
                  >
                    {sec.items.map((item) => (
                      <li
                        key={`${item.id}-${item.extraTags
                          .map((x) => x.tag.id)
                          .slice()
                          .sort()
                          .join(",")}`}
                      >
                        <DraftSubItemRow
                          projectId={props.projectId}
                          variant="profile"
                          parentTask={parentForRow}
                          item={{
                            id: item.id,
                            title: item.title,
                            description: item.description,
                            status: item.status,
                            group: item.group,
                            extraTags: item.extraTags,
                          }}
                          workspaceTags={props.workspaceTags}
                          busyId={busyId}
                          onSetBusy={setBusyId}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
