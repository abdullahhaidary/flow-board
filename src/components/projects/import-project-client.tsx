"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { TaskStatus } from "@/generated/prisma/browser";
import { PROJECT_IMPORT_EXAMPLE_JSON } from "@/lib/import-example-json";
import {
  safeParseProjectImport,
  type ProjectImportInput,
} from "@/lib/validators/import";
import { importProjectAction } from "@/server/actions/import";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { FileJson, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

function countTaskStatuses(tasks: ProjectImportInput["tasks"]): Readonly<{
  readonly todo: number;
  readonly inProgress: number;
  readonly done: number;
  readonly total: number;
}> {
  let todo = 0;
  let inProgress = 0;
  let done = 0;
  for (const t of tasks) {
    const s = t.status ?? TaskStatus.TODO;
    if (s === TaskStatus.TODO) todo += 1;
    else if (s === TaskStatus.IN_PROGRESS) inProgress += 1;
    else done += 1;
  }
  return { todo, inProgress, done, total: tasks.length };
}

function collectPreviewTags(payload: ProjectImportInput): readonly string[] {
  const byLower = new Map<string, string>();
  for (const t of payload.tags ?? []) {
    const k = t.name.trim().toLowerCase();
    if (!byLower.has(k)) byLower.set(k, t.name.trim());
  }
  for (const task of payload.tasks) {
    for (const n of task.tags ?? []) {
      const k = n.trim().toLowerCase();
      if (!byLower.has(k)) byLower.set(k, n.trim());
    }
  }
  return [...byLower.values()].sort((a, b) => a.localeCompare(b));
}

function collectPreviewGroups(payload: ProjectImportInput): readonly string[] {
  const byLower = new Map<string, string>();
  for (const g of payload.groups ?? []) {
    const k = g.name.trim().toLowerCase();
    if (!byLower.has(k)) byLower.set(k, g.name.trim());
  }
  for (const task of payload.tasks) {
    if (task.group) {
      const k = task.group.trim().toLowerCase();
      if (!byLower.has(k)) byLower.set(k, task.group.trim());
    }
  }
  return [...byLower.values()].sort((a, b) => a.localeCompare(b));
}

function collectPreviewEmails(payload: ProjectImportInput): readonly string[] {
  const set = new Set<string>();
  for (const task of payload.tasks) {
    if (task.assigneeEmail) {
      set.add(task.assigneeEmail.trim().toLowerCase());
    }
    for (const c of task.comments ?? []) {
      if (c.authorEmail) {
        set.add(c.authorEmail.trim().toLowerCase());
      }
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

type PreviewState =
  | {
      readonly kind: "ok";
      readonly payload: ProjectImportInput;
      readonly counts: ReturnType<typeof countTaskStatuses>;
      readonly tagNames: readonly string[];
      readonly groupNames: readonly string[];
      readonly emails: readonly string[];
    }
  | {
      readonly kind: "error";
      readonly message: string;
      readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
    };

export function ImportProjectClient(props: {
  readonly projects: ReadonlyArray<{ readonly id: string; readonly name: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [jsonText, setJsonText] = React.useState(PROJECT_IMPORT_EXAMPLE_JSON);
  const [intoExisting, setIntoExisting] = React.useState(false);
  const [projectId, setProjectId] = React.useState(
    () => props.projects[0]?.id ?? "",
  );
  const [createNameOverride, setCreateNameOverride] = React.useState("");
  const [renameDraft, setRenameDraft] = React.useState(
    () => props.projects[0]?.name ?? "",
  );
  const [preview, setPreview] = React.useState<PreviewState | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  function parseJson(): ProjectImportInput | null {
    let raw: unknown;
    try {
      raw = JSON.parse(jsonText) as unknown;
    } catch {
      setPreview({
        kind: "error",
        message: "Invalid JSON — check commas and quotes.",
      });
      toast.error("Invalid JSON");
      return null;
    }
    const parsed = safeParseProjectImport(raw);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      setPreview({
        kind: "error",
        message: "Validation failed.",
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      });
      toast.error("Validation failed");
      return null;
    }
    if (!intoExisting && !parsed.data.project) {
      setPreview({
        kind: "error",
        message:
          'When creating a new project, include a top-level "project" object with a name.',
      });
      toast.error("Missing project block");
      return null;
    }
    return parsed.data;
  }

  function handleValidate(): void {
    const data = parseJson();
    if (!data) return;
    setPreview({
      kind: "ok",
      payload: data,
      counts: countTaskStatuses(data.tasks),
      tagNames: collectPreviewTags(data),
      groupNames: collectPreviewGroups(data),
      emails: collectPreviewEmails(data),
    });
    toast.success("JSON looks valid");
  }

  function handleDownloadExample(): void {
    const blob = new Blob([PROJECT_IMPORT_EXAMPLE_JSON], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "flowboard-import-example.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>): void {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setJsonText(text);
      setPreview(null);
      toast.message(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handleImport(): void {
    const data = parseJson();
    if (!data) return;
    if (intoExisting) {
      if (!projectId) {
        toast.error("Select an existing project.");
        return;
      }
    }

    startTransition(async () => {
      const selected = props.projects.find((p) => p.id === projectId);

      const mode = intoExisting
        ? ({
            kind: "intoExisting" as const,
            projectId,
            payload: data,
            renameTo:
              selected &&
              renameDraft.trim() !== selected.name.trim()
                ? renameDraft.trim()
                : undefined,
          })
        : ({
            kind: "createNew" as const,
            payload: data,
            overrideName:
              createNameOverride.trim() !== ""
                ? createNameOverride.trim()
                : undefined,
          });

      const res = await importProjectAction(mode);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const s = res.data;
      const warnMsg =
        s.warnings.length > 0
          ? ` Warnings: ${s.warnings.length}`
          : "";
      toast.success(
        `Imported ${s.tasksCreated} tasks, ${s.groupsCreated} new groups, ${s.tagsCreated} new tags, ${s.commentsCreated} comments.${warnMsg}`,
        s.warnings.length > 0
          ? {
              description: s.warnings.slice(0, 8).join("\n"),
            }
          : undefined,
      );
      router.replace(`/projects/${s.projectId}`);
      router.refresh();
    });
  }

  const selectedProjectName =
    props.projects.find((p) => p.id === projectId)?.name ?? null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">JSON source</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs defaultValue="paste" className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="paste">Paste JSON</TabsTrigger>
              <TabsTrigger value="upload">Upload file</TabsTrigger>
            </TabsList>
            <TabsContent value="paste" className="mt-4">
              <p className="text-sm text-muted-foreground">
                Type or paste JSON into the editor below.
              </p>
            </TabsContent>
            <TabsContent value="upload" className="mt-4 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileJson className="mr-2 h-4 w-4" />
                Choose .json file
              </Button>
              <p className="text-sm text-muted-foreground">
                File contents load into the editor below (same as paste).
              </p>
            </TabsContent>
          </Tabs>
          <div className="space-y-2">
            <Label htmlFor="import-json">Payload</Label>
            <Textarea
              id="import-json"
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setPreview(null);
              }}
              className="min-h-[280px] font-mono text-sm"
              spellCheck={false}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={handleValidate}>
              Validate
            </Button>
            <Button type="button" variant="outline" onClick={handleDownloadExample}>
              Download example
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Import target</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3">
            <Checkbox
              id="into-existing"
              checked={intoExisting}
              onCheckedChange={(c) => {
                const next = c === true;
                setIntoExisting(next);
                setPreview(null);
                if (next && props.projects.length > 0) {
                  const first = props.projects[0];
                  setProjectId(first.id);
                  setRenameDraft(first.name);
                }
              }}
            />
            <div className="space-y-1">
              <Label htmlFor="into-existing" className="cursor-pointer">
                Import into an existing project
              </Label>
              <p className="text-sm text-muted-foreground">
                When unchecked, a new project is created from the
                &quot;project&quot; section of your JSON.
              </p>
            </div>
          </div>

          {intoExisting ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Project</Label>
                {props.projects.length === 0 ? (
                  <p className="text-sm text-destructive">
                    No projects in this workspace. Create one first or import as a
                    new project.
                  </p>
                ) : (
                  <Select
                    value={projectId}
                    onValueChange={(id) => {
                      setProjectId(id);
                      const p = props.projects.find((x) => x.id === id);
                      if (p) setRenameDraft(p.name);
                      setPreview(null);
                    }}
                  >
                    <SelectTrigger className="max-w-md">
                      <SelectValue placeholder="Select project" />
                    </SelectTrigger>
                    <SelectContent>
                      {props.projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {props.projects.length > 0 ? (
                <div className="space-y-2">
                  <Label htmlFor="rename-project">Project name (rename optional)</Label>
                  <Input
                    id="rename-project"
                    className="max-w-md"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Change this to rename the project when importing.
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="override-name">Override project name (optional)</Label>
              <Input
                id="override-name"
                className="max-w-md"
                placeholder="Leave empty to use JSON project.name"
                value={createNameOverride}
                onChange={(e) => setCreateNameOverride(e.target.value)}
              />
            </div>
          )}

          <Button
            type="button"
            onClick={handleImport}
            disabled={
              pending ||
              (intoExisting && props.projects.length === 0) ||
              (intoExisting && !projectId)
            }
            className="w-full sm:w-auto"
          >
            {pending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing…
              </>
            ) : (
              "Import"
            )}
          </Button>
        </CardContent>
      </Card>

      {preview ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {preview.kind === "error" ? (
              <div className="space-y-2">
                <p className="text-sm text-destructive">{preview.message}</p>
                {preview.fieldErrors ? (
                  <ul className="list-inside list-disc text-sm text-muted-foreground">
                    {Object.entries(preview.fieldErrors).map(([k, v]) => (
                      <li key={k}>
                        {k}: {v.join(", ")}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <>
                <div className="text-sm">
                  <span className="font-medium">Target: </span>
                  {intoExisting && selectedProjectName ? (
                    <span>
                      Existing project &quot;{selectedProjectName}&quot;
                    </span>
                  ) : preview.payload.project ? (
                    <span>
                      New project &quot;{preview.payload.project.name}&quot;
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      Existing project (JSON project block ignored)
                    </span>
                  )}
                </div>
                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  <div className="rounded-lg border border-border p-3">
                    <p className="font-medium">Tasks</p>
                    <p className="mt-1 text-muted-foreground">
                      Total {preview.counts.total} — To do{" "}
                      {preview.counts.todo}, In progress{" "}
                      {preview.counts.inProgress}, Done {preview.counts.done}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="font-medium">Tags referenced</p>
                    <p
                      className={cn(
                        "mt-1 text-muted-foreground",
                        preview.tagNames.length === 0 && "italic",
                      )}
                    >
                      {preview.tagNames.length > 0
                        ? preview.tagNames.join(", ")
                        : "None"}
                    </p>
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3 text-sm">
                  <p className="font-medium">Task groups referenced</p>
                  <p
                    className={cn(
                      "mt-1 text-muted-foreground",
                      preview.groupNames.length === 0 && "italic",
                    )}
                  >
                    {preview.groupNames.length > 0
                      ? preview.groupNames.join(", ")
                      : "None"}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3 text-sm">
                  <p className="font-medium">Emails referenced</p>
                  <p
                    className={cn(
                      "mt-1 text-muted-foreground",
                      preview.emails.length === 0 && "italic",
                    )}
                  >
                    {preview.emails.length > 0
                      ? preview.emails.join(", ")
                      : "None (assignees/comments)"}
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
