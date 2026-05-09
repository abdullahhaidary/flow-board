import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import {
  requireSessionUser,
  resolveWorkspaceId,
} from "@/server/auth-context";
import { createProjectAction } from "@/server/actions/projects";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

async function createProject(formData: FormData): Promise<void> {
  "use server";
  const userInner = await requireSessionUser();
  const ws = await resolveWorkspaceId(userInner.id);
  if (!ws) redirect("/settings");

  const rawName = formData.get("name");
  const rawDesc = formData.get("description");
  const rawColor = formData.get("color");
  const res = await createProjectAction({
    name: typeof rawName === "string" ? rawName : "",
    description:
      typeof rawDesc === "string" && rawDesc.length > 0 ? rawDesc : undefined,
    color:
      typeof rawColor === "string" && /^#[0-9A-Fa-f]{6}$/.test(rawColor)
        ? rawColor
        : "#6366f1",
  });
  if (res.ok) {
    redirect(`/projects/${res.data.id}`);
  }
}

export default async function NewProjectPage() {
  const user = await requireSessionUser();
  const workspaceId = await resolveWorkspaceId(user.id);

  if (!workspaceId) {
    redirect("/settings");
  }

  const wsName = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { name: true },
  });

  return (
    <div className="mx-auto max-w-xl">
      <Button variant="ghost" asChild className="mb-6 -ml-2">
        <Link href="/projects">← Back to projects</Link>
      </Button>
      <Card>
        <CardHeader>
          <CardTitle>New project</CardTitle>
          <CardDescription>
            Add a project to workspace{" "}
            <span className="font-medium text-foreground">
              {wsName?.name ?? ""}
            </span>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={createProject} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" required placeholder="Website launch" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Goals, scope, links…"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="color">Accent color</Label>
              <Input
                id="color"
                name="color"
                type="color"
                defaultValue="#6366f1"
                className="h-12 w-24 cursor-pointer"
              />
            </div>
            <Button type="submit">Create project</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
