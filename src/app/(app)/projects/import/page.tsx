import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/server/db";
import {
  requireSessionUser,
  resolveWorkspaceId,
} from "@/server/auth-context";
import { Button } from "@/components/ui/button";
import { ImportProjectClient } from "@/components/projects/import-project-client";

export default async function ImportProjectPage() {
  const user = await requireSessionUser();
  const workspaceId = await resolveWorkspaceId(user.id);

  if (!workspaceId) {
    return (
      <p className="text-muted-foreground">
        Select a workspace from the sidebar.
      </p>
    );
  }

  const projects = await prisma.project.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/projects">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Projects
          </Link>
        </Button>
      </div>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Import project</h1>
        <p className="mt-2 text-muted-foreground">
          Paste JSON or upload a file. Create a new project or add tasks to an
          existing one. Assignees and comment authors are matched by email;
          tags are matched by name (case-insensitive).
        </p>
      </div>
      <ImportProjectClient projects={projects} />
    </div>
  );
}
