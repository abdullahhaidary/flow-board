import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import {
  archiveProjectAction,
  deleteProjectAction,
  updateProjectAction,
} from "@/server/actions/projects";
import { ProjectGroupsSettings } from "@/components/projects/project-groups-settings";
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

async function saveProject(
  projectId: string,
  formData: FormData,
): Promise<void> {
  "use server";
  await requireSessionUser();
  const name = formData.get("name");
  const description = formData.get("description");
  await updateProjectAction(projectId, {
    name: typeof name === "string" ? name : undefined,
    description:
      typeof description === "string" ? description : undefined,
  });
}

async function archive(projectId: string): Promise<void> {
  "use server";
  await requireSessionUser();
  await archiveProjectAction(projectId);
  redirect("/projects");
}

async function remove(projectId: string): Promise<void> {
  "use server";
  await requireSessionUser();
  await deleteProjectAction(projectId);
  redirect("/projects");
}

export default async function ProjectSettingsPage({
  params,
}: Readonly<{
  params: Promise<{ projectId: string }>;
}>) {
  const { projectId } = await params;
  const user = await requireSessionUser();

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      workspace: { members: { some: { userId: user.id } } },
    },
  });

  if (!project) notFound();

  const taskGroups = await prisma.taskGroup.findMany({
    where: { projectId: project.id },
    orderBy: { position: "asc" },
    select: { id: true, name: true, color: true, position: true },
  });

  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Project details</CardTitle>
          <CardDescription>Update name and description.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveProject.bind(null, project.id)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                name="name"
                required
                defaultValue={project.name}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                defaultValue={project.description ?? ""}
              />
            </div>
            <Button type="submit">Save</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Groups</CardTitle>
          <CardDescription>
            Organize tasks into sections on the board (e.g. Marketing). Tasks
            stay in groups when you drag across columns.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectGroupsSettings
            projectId={project.id}
            initialGroups={taskGroups}
          />
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Danger zone</CardTitle>
          <CardDescription>
            Archive hides the project from active lists. Delete removes all
            tasks permanently.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <form action={archive.bind(null, project.id)}>
            <Button type="submit" variant="secondary">
              Archive project
            </Button>
          </form>
          <form action={remove.bind(null, project.id)}>
            <Button type="submit" variant="destructive">
              Delete project
            </Button>
          </form>
        </CardContent>
      </Card>

      <Button variant="outline" asChild>
        <Link href={`/projects/${project.id}`}>← Back to board</Link>
      </Button>
    </div>
  );
}
