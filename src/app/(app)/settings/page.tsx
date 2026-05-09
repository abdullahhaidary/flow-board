import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import {
  requireSessionUser,
  resolveWorkspaceId,
} from "@/server/auth-context";
import { inviteWorkspaceMemberAction } from "@/server/actions/members";
import { createTagAction } from "@/server/actions/tags";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

async function inviteMember(formData: FormData): Promise<void> {
  "use server";
  const user = await requireSessionUser();
  const ws = await resolveWorkspaceId(user.id);
  if (!ws) redirect("/dashboard");
  const email = formData.get("email");
  await inviteWorkspaceMemberAction({
    workspaceId: ws,
    email: typeof email === "string" ? email : "",
  });
}

async function createTag(formData: FormData): Promise<void> {
  "use server";
  const user = await requireSessionUser();
  const ws = await resolveWorkspaceId(user.id);
  if (!ws) redirect("/dashboard");
  const name = formData.get("name");
  const color = formData.get("color");
  await createTagAction({
    workspaceId: ws,
    name: typeof name === "string" ? name : "",
    color:
      typeof color === "string" && /^#[0-9A-Fa-f]{6}$/.test(color)
        ? color
        : "#94a3b8",
  });
}

export default async function SettingsPage() {
  const user = await requireSessionUser();
  const workspaceId = await resolveWorkspaceId(user.id);

  if (!workspaceId) {
    return (
      <p className="text-muted-foreground">
        Join a workspace to manage settings.
      </p>
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      members: {
        include: { user: { select: { email: true, name: true } } },
      },
      tags: { orderBy: { name: "asc" } },
    },
  });

  if (!workspace) {
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Workspace settings</h1>
        <p className="text-muted-foreground">{workspace.name}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invite teammate</CardTitle>
          <CardDescription>
            User must already have an account. Enter their registered email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={inviteMember} className="flex flex-wrap gap-3">
            <Input
              type="email"
              name="email"
              placeholder="colleague@company.com"
              required
              className="max-w-sm flex-1"
            />
            <Button type="submit">Invite</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {workspace.members.map((m) => (
            <div
              key={`${m.workspaceId}-${m.userId}`}
              className="flex justify-between rounded-lg border border-border px-3 py-2 text-sm"
            >
              <span>{m.user.name}</span>
              <span className="text-muted-foreground">{m.role}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tags</CardTitle>
          <CardDescription>
            Workspace-wide labels for tasks on Kanban cards.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {workspace.tags.map((t) => (
              <span
                key={t.id}
                className="rounded-full border px-3 py-1 text-xs font-medium"
                style={{ borderColor: t.color, color: t.color }}
              >
                {t.name}
              </span>
            ))}
          </div>
          <form action={createTag} className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label htmlFor="tagName">New tag name</Label>
              <Input id="tagName" name="name" required placeholder="design" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tagColor">Color</Label>
              <Input
                id="tagColor"
                name="color"
                type="color"
                defaultValue="#94a3b8"
                className="h-10 w-20 cursor-pointer"
              />
            </div>
            <Button type="submit">Add tag</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
