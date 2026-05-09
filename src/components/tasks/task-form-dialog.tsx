"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { TaskPriority, TaskStatus } from "@/generated/prisma/browser";
import {
  createTaskSchema,
  updateTaskSchema,
  type UpdateTaskInput,
} from "@/lib/validators/task";
import { createTaskAction, updateTaskAction } from "@/server/actions/tasks";
import { createGroupAction } from "@/server/actions/groups";
import { createCommentAction } from "@/server/actions/comments";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { TagPicker } from "@/components/tasks/tag-picker";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  TaskBoardGroup,
  TaskBoardTask,
} from "@/components/kanban/task-board-types";
import { escapeHtml } from "@/lib/escape-html";
import { taskProfileHref } from "@/lib/task-profile-href";

const taskCreateClientSchema = createTaskSchema.omit({ projectId: true });
type CreateFormInput = z.infer<typeof taskCreateClientSchema>;

type Member = Readonly<{ id: string; name: string }>;
type Tag = Readonly<{ id: string; name: string; color: string }>;
type CommentRow = Readonly<{
  id: string;
  content: string;
  createdAt: string;
  author: { name: string };
}>;

export function TaskFormDialog(props: {
  readonly projectId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mode: "create" | "edit";
  readonly defaultStatus: TaskStatus;
  readonly task: TaskBoardTask | null;
  readonly members: readonly Member[];
  readonly tags: readonly Tag[];
  readonly groups: readonly TaskBoardGroup[];
  readonly comments: readonly CommentRow[];
}): React.ReactElement {
  const router = useRouter();
  const [comment, setComment] = React.useState("");
  const [newGroupName, setNewGroupName] = React.useState("");

  const createForm = useForm<CreateFormInput>({
    resolver: zodResolver(taskCreateClientSchema),
    defaultValues: {
      title: "",
      description: "",
      status: props.defaultStatus,
      priority: "MEDIUM",
      dueDate: null,
      estimatedEndDate: null,
      groupId: null,
      assigneeId: null,
      tagIds: [],
    },
  });

  const updateDefaults = React.useMemo((): UpdateTaskInput => {
    if (!props.task || props.mode !== "edit") {
      return {};
    }
    return {
      title: props.task.title,
      description: props.task.description ?? "",
      status: props.task.status,
      priority: props.task.priority,
      dueDate: props.task.dueDate,
      estimatedEndDate: props.task.estimatedEndDate,
      groupId: props.task.groupId,
      assigneeId: props.task.assignee?.id ?? null,
      tagIds: props.task.tags.map((t) => t.tag.id),
    };
  }, [props.task, props.mode]);

  const updateForm = useForm<UpdateTaskInput>({
    resolver: zodResolver(updateTaskSchema),
    values: updateDefaults,
  });

  React.useEffect(() => {
    if (props.open && props.mode === "create") {
      createForm.reset({
        title: "",
        description: "",
        status: props.defaultStatus,
        priority: "MEDIUM",
        dueDate: null,
        estimatedEndDate: null,
        groupId: null,
        assigneeId: null,
        tagIds: [],
      });
    }
  }, [props.open, props.mode, props.defaultStatus, createForm]);

  async function onCreate(data: CreateFormInput) {
    const res = await createTaskAction({
      ...data,
      projectId: props.projectId,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Task created");
    props.onOpenChange(false);
    router.refresh();
  }

  async function onUpdate(data: UpdateTaskInput) {
    if (!props.task) return;
    const res = await updateTaskAction(props.task.id, data);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Task updated");
    props.onOpenChange(false);
    router.refresh();
  }

  async function handleQuickCreateGroup(): Promise<void> {
    const name = newGroupName.trim();
    if (!name) {
      toast.error("Enter a group name.");
      return;
    }
    const res = await createGroupAction({
      projectId: props.projectId,
      name,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    createForm.setValue("groupId", res.data.id);
    updateForm.setValue("groupId", res.data.id);
    setNewGroupName("");
    toast.success("Group created");
    router.refresh();
  }

  async function onAddComment() {
    if (!props.task || !comment.trim()) return;
    const res = await createCommentAction({
      taskId: props.task.id,
      content: comment.trim(),
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setComment("");
    router.refresh();
  }

  if (props.mode === "edit" && props.open && !props.task) {
    return (
      <Dialog open={props.open} onOpenChange={props.onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Loading task…</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Refresh if this persists.
          </p>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {props.mode === "create" ? "New task" : "Edit task"}
          </DialogTitle>
          {props.mode === "edit" && props.task ? (
            <p className="text-sm">
              <Link
                href={taskProfileHref(props.projectId, props.task.id)}
                className="text-primary underline-offset-4 hover:underline"
                onClick={() => props.onOpenChange(false)}
              >
                Open full profile
              </Link>
            </p>
          ) : null}
        </DialogHeader>

        {props.mode === "create" ? (
          <form
            className="space-y-4"
            onSubmit={createForm.handleSubmit(onCreate)}
          >
            <div>
              <Label htmlFor="title">Title</Label>
              <Input id="title" {...createForm.register("title")} />
              {createForm.formState.errors.title ? (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.title.message}
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" {...createForm.register("description")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Status</Label>
                <Select
                  value={createForm.watch("status")}
                  onValueChange={(v) =>
                    createForm.setValue("status", v as TaskStatus)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODO">To do</SelectItem>
                    <SelectItem value="IN_PROGRESS">In progress</SelectItem>
                    <SelectItem value="DONE">Done</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Priority</Label>
                <Select
                  value={createForm.watch("priority")}
                  onValueChange={(v) =>
                    createForm.setValue("priority", v as TaskPriority)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="URGENT">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="due">Due date</Label>
              <Input
                id="due"
                type="date"
                value={
                  createForm.watch("dueDate")
                    ? format(new Date(createForm.watch("dueDate")!), "yyyy-MM-dd")
                    : ""
                }
                onChange={(e) =>
                  createForm.setValue(
                    "dueDate",
                    e.target.value ? new Date(e.target.value) : null,
                  )
                }
              />
            </div>
            <div>
              <Label htmlFor="est">Estimated end</Label>
              <Input
                id="est"
                type="date"
                value={
                  createForm.watch("estimatedEndDate")
                    ? format(
                        new Date(createForm.watch("estimatedEndDate")!),
                        "yyyy-MM-dd",
                      )
                    : ""
                }
                onChange={(e) =>
                  createForm.setValue(
                    "estimatedEndDate",
                    e.target.value ? new Date(e.target.value) : null,
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Group</Label>
              <Select
                value={createForm.watch("groupId") ?? "__none"}
                onValueChange={(v) =>
                  createForm.setValue(
                    "groupId",
                    v === "__none" ? null : v,
                  )
                }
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
              <div className="flex gap-2">
                <Input
                  placeholder="New group name"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleQuickCreateGroup()}
                >
                  Add group
                </Button>
              </div>
            </div>
            <div>
              <Label>Assignee</Label>
              <Select
                value={createForm.watch("assigneeId") ?? "__none"}
                onValueChange={(v) =>
                  createForm.setValue(
                    "assigneeId",
                    v === "__none" ? null : v,
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Unassigned</SelectItem>
                  {props.members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <TagPicker
              tags={props.tags}
              value={createForm.watch("tagIds") ?? []}
              onChange={(ids) => createForm.setValue("tagIds", ids)}
            />
            <Button type="submit" className="w-full">
              Create task
            </Button>
          </form>
        ) : (
          <Tabs defaultValue="details">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="comments">Comments</TabsTrigger>
            </TabsList>
            <TabsContent value="details" className="space-y-4 pt-4">
              <form
                className="space-y-4"
                onSubmit={updateForm.handleSubmit(onUpdate)}
              >
                <div>
                  <Label htmlFor="et">Title</Label>
                  <Input id="et" {...updateForm.register("title")} />
                </div>
                <div>
                  <Label htmlFor="ed">Description</Label>
                  <Textarea id="ed" {...updateForm.register("description")} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Status</Label>
                    <Select
                      value={updateForm.watch("status")}
                      onValueChange={(v) =>
                        updateForm.setValue("status", v as TaskStatus)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="TODO">To do</SelectItem>
                        <SelectItem value="IN_PROGRESS">In progress</SelectItem>
                        <SelectItem value="DONE">Done</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Priority</Label>
                    <Select
                      value={updateForm.watch("priority")}
                      onValueChange={(v) =>
                        updateForm.setValue("priority", v as TaskPriority)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="MEDIUM">Medium</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="URGENT">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="due2">Due date</Label>
                  <Input
                    id="due2"
                    type="date"
                    value={
                      updateForm.watch("dueDate")
                        ? format(
                            new Date(updateForm.watch("dueDate")!),
                            "yyyy-MM-dd",
                          )
                        : ""
                    }
                    onChange={(e) =>
                      updateForm.setValue(
                        "dueDate",
                        e.target.value ? new Date(e.target.value) : null,
                      )
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="est2">Estimated end</Label>
                  <Input
                    id="est2"
                    type="date"
                    value={
                      updateForm.watch("estimatedEndDate")
                        ? format(
                            new Date(updateForm.watch("estimatedEndDate")!),
                            "yyyy-MM-dd",
                          )
                        : ""
                    }
                    onChange={(e) =>
                      updateForm.setValue(
                        "estimatedEndDate",
                        e.target.value ? new Date(e.target.value) : null,
                      )
                    }
                  />
                </div>
                {props.task?.forecastEndDate ? (
                  <p className="text-xs text-muted-foreground">
                    Forecast:{" "}
                    {format(
                      new Date(props.task.forecastEndDate),
                      "MMM d, yyyy",
                    )}
                  </p>
                ) : null}
                <div className="space-y-2">
                  <Label>Group</Label>
                  <Select
                    value={updateForm.watch("groupId") ?? "__none"}
                    onValueChange={(v) =>
                      updateForm.setValue(
                        "groupId",
                        v === "__none" ? null : v,
                      )
                    }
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
                  <div className="flex gap-2">
                    <Input
                      placeholder="New group name"
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void handleQuickCreateGroup()}
                    >
                      Add group
                    </Button>
                  </div>
                </div>
                {props.task &&
                (props.task.startedAt || props.task.completedAt) ? (
                  <p className="text-xs text-muted-foreground">
                    {props.task.startedAt
                      ? `Started ${format(new Date(props.task.startedAt), "PP")}`
                      : null}
                    {props.task.startedAt && props.task.completedAt
                      ? " · "
                      : null}
                    {props.task.completedAt
                      ? `Completed ${format(new Date(props.task.completedAt), "PP")}`
                      : null}
                  </p>
                ) : null}
                <div>
                  <Label>Assignee</Label>
                  <Select
                    value={updateForm.watch("assigneeId") ?? "__none"}
                    onValueChange={(v) =>
                      updateForm.setValue(
                        "assigneeId",
                        v === "__none" ? null : v,
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Unassigned</SelectItem>
                      {props.members.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <TagPicker
                  tags={props.tags}
                  value={updateForm.watch("tagIds") ?? []}
                  onChange={(ids) => updateForm.setValue("tagIds", ids)}
                />
                <Button type="submit" className="w-full">
                  Save changes
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="comments" className="pt-4">
              <ScrollArea className="h-64 pr-3">
                <div className="space-y-3">
                  {props.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-border bg-muted/40 p-3 text-sm"
                    >
                      <p className="font-medium">{escapeHtml(c.author.name)}</p>
                      <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                        {escapeHtml(c.content)}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {format(new Date(c.createdAt), "PPp")}
                      </p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <Separator className="my-4" />
              <div className="space-y-2">
                <Label htmlFor="nc">New comment</Label>
                <Textarea
                  id="nc"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write a comment…"
                />
                <Button type="button" onClick={() => void onAddComment()}>
                  Post comment
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}

