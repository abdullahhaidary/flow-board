import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import { ProjectTabs } from "@/components/projects/project-tabs";

export default async function ProjectLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}>) {
  const { projectId } = await params;
  const user = await requireSessionUser();

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      workspace: { members: { some: { userId: user.id } } },
    },
    select: { id: true, name: true, color: true },
  });

  if (!project) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl">
      <ProjectTabs
        projectId={project.id}
        title={project.name}
        color={project.color}
      />
      {children}
    </div>
  );
}
