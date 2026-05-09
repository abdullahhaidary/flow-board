"use client";

import * as React from "react";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createCommentAction } from "@/server/actions/comments";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export type TaskProfileCommentRow = Readonly<{
  id: string;
  content: string;
  createdAt: string;
  author: { name: string };
  attachments: ReadonlyArray<{
    readonly id: string;
    readonly fileName: string;
  }>;
}>;

export function TaskProfileComments(props: {
  readonly projectId: string;
  readonly taskId: string;
  readonly initialComments: readonly TaskProfileCommentRow[];
}): React.ReactElement {
  const router = useRouter();
  const [content, setContent] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const [pending, setPending] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = content.trim();
    if (!text) {
      toast.error("Write a comment first.");
      return;
    }

    setPending(true);
    try {
      const attachments: Array<{
        storageKey: string;
        fileName: string;
        mimeType: string;
        sizeBytes: number;
      }> = [];

      for (const file of files) {
        const fd = new FormData();
        fd.set("file", file);
        const res = await fetch(
          `/api/tasks/${encodeURIComponent(props.taskId)}/comment-files`,
          { method: "POST", body: fd },
        );
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error ?? "Upload failed");
        }
        const meta = (await res.json()) as {
          storageKey: string;
          fileName: string;
          mimeType: string;
          sizeBytes: number;
        };
        attachments.push(meta);
      }

      const res = await createCommentAction({
        taskId: props.taskId,
        content: text,
        attachments: attachments.length > 0 ? attachments : undefined,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      setContent("");
      setFiles([]);
      toast.success("Comment added");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Comments</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <form className="space-y-3" onSubmit={(e) => void onSubmit(e)}>
          <div>
            <Label htmlFor="comment-body">New comment</Label>
            <Textarea
              id="comment-body"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write an update…"
              className="mt-1 min-h-[100px]"
              disabled={pending}
            />
          </div>
          <div>
            <Label htmlFor="comment-files">Images (optional)</Label>
            <input
              id="comment-files"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="mt-1 block w-full text-sm text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-1.5"
              disabled={pending}
              onChange={(e) => {
                const list = e.target.files;
                setFiles(list ? Array.from(list) : []);
              }}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG, PNG, WebP, or GIF — max 5 MB each.
            </p>
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Sending…" : "Post comment"}
          </Button>
        </form>

        <Separator />

        <ul className="space-y-6">
          {props.initialComments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comments yet.</p>
          ) : (
            props.initialComments.map((c) => (
              <li key={c.id} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-medium">{c.author.name}</span>
                  <time
                    className="text-xs text-muted-foreground"
                    dateTime={c.createdAt}
                  >
                    {format(new Date(c.createdAt), "PPp")}
                  </time>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {c.content}
                </p>
                {c.attachments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {c.attachments.map((a) => (
                      // eslint-disable-next-line @next/next/no-img-element -- authenticated same-origin API
                      <img
                        key={a.id}
                        src={`/api/attachments/${encodeURIComponent(a.id)}`}
                        alt={a.fileName}
                        className="max-h-48 max-w-full rounded-lg border border-border object-contain"
                      />
                    ))}
                  </div>
                ) : null}
              </li>
            ))
          )}
        </ul>
      </CardContent>
    </Card>
  );
}
