"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  createGroupAction,
  deleteGroupAction,
  reorderGroupsAction,
  updateGroupAction,
} from "@/server/actions/groups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";

type Row = Readonly<{
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly position: number;
}>;

export function ProjectGroupsSettings(props: {
  readonly projectId: string;
  readonly initialGroups: readonly Row[];
}): React.ReactElement {
  const router = useRouter();
  const [newName, setNewName] = React.useState("");
  const [newColor, setNewColor] = React.useState("#94a3b8");

  async function persistOrder(next: readonly Row[]): Promise<void> {
    const res = await reorderGroupsAction({
      projectId: props.projectId,
      orderedIds: next.map((g) => g.id),
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  async function move(index: number, dir: -1 | 1): Promise<void> {
    const j = index + dir;
    if (j < 0 || j >= props.initialGroups.length) return;
    const next = [...props.initialGroups];
    const tmp = next[index];
    next[index] = next[j]!;
    next[j] = tmp!;
    await persistOrder(next);
  }

  async function saveRow(
    id: string,
    name: string,
    color: string,
  ): Promise<void> {
    const res = await updateGroupAction(id, { name, color });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Group updated");
    router.refresh();
  }

  async function remove(id: string): Promise<void> {
    const res = await deleteGroupAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Group removed");
    router.refresh();
  }

  async function handleCreate(): Promise<void> {
    const name = newName.trim();
    if (!name) {
      toast.error("Enter a group name.");
      return;
    }
    const res = await createGroupAction({
      projectId: props.projectId,
      name,
      color: newColor,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setNewName("");
    toast.success("Group created");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-border p-3">
        <div className="min-w-[140px] flex-1 space-y-1">
          <Label htmlFor="new-group-name">New group</Label>
          <Input
            id="new-group-name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Marketing"
          />
        </div>
        <div className="w-28 space-y-1">
          <Label htmlFor="new-group-color">Color</Label>
          <Input
            id="new-group-color"
            type="color"
            className="h-10 cursor-pointer p-1"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
          />
        </div>
        <Button type="button" onClick={() => void handleCreate()}>
          Create
        </Button>
      </div>
      {props.initialGroups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No groups yet. Create groups from a task or import JSON.
        </p>
      ) : (
        <ul className="space-y-4">
          {props.initialGroups.map((g, index) => (
            <GroupRowEditor
              key={`${g.id}-${g.name}-${g.color}-${g.position}`}
              group={g}
              canUp={index > 0}
              canDown={index < props.initialGroups.length - 1}
              onMoveUp={() => void move(index, -1)}
              onMoveDown={() => void move(index, 1)}
              onSave={(name, color) => void saveRow(g.id, name, color)}
              onDelete={() => void remove(g.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function GroupRowEditor(props: {
  readonly group: Row;
  readonly canUp: boolean;
  readonly canDown: boolean;
  readonly onMoveUp: () => void;
  readonly onMoveDown: () => void;
  readonly onSave: (name: string, color: string) => void;
  readonly onDelete: () => void;
}): React.ReactElement {
  const [name, setName] = React.useState(props.group.name);
  const [color, setColor] = React.useState(props.group.color);

  return (
    <li className="flex flex-wrap items-end gap-2 rounded-lg border border-border p-3">
      <div className="min-w-[140px] flex-1 space-y-1">
        <Label htmlFor={`gn-${props.group.id}`}>Name</Label>
        <Input
          id={`gn-${props.group.id}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="w-28 space-y-1">
        <Label htmlFor={`gc-${props.group.id}`}>Color</Label>
        <Input
          id={`gc-${props.group.id}`}
          type="color"
          className="h-10 cursor-pointer p-1"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        />
      </div>
      <div className="flex gap-1">
        <Button
          type="button"
          size="icon"
          variant="outline"
          disabled={!props.canUp}
          onClick={props.onMoveUp}
          aria-label="Move up"
        >
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          disabled={!props.canDown}
          onClick={props.onMoveDown}
          aria-label="Move down"
        >
          <ArrowDown className="h-4 w-4" />
        </Button>
      </div>
      <Button
        type="button"
        variant="secondary"
        onClick={() => props.onSave(name.trim(), color)}
      >
        Save
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-destructive"
        onClick={props.onDelete}
        aria-label="Delete group"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </li>
  );
}
