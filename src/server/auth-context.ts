import { redirect } from "next/navigation";
import type { Project, WorkspaceRole } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { auth } from "@/auth";

export type SessionUser = Readonly<{
  id: string;
  email: string;
  name: string;
  image: string | null;
}>;

export async function requireSessionUser(): Promise<SessionUser> {
  const session = await auth();
  const id = session?.user?.id;
  const email = session?.user?.email;
  const name = session?.user?.name;
  if (!id || !email || name === undefined || name === null) {
    redirect("/login");
  }
  return {
    id,
    email,
    name,
    image: session?.user?.image ?? null,
  };
}

export async function resolveWorkspaceId(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { lastWorkspaceId: true },
  });
  if (!user) return null;
  if (user.lastWorkspaceId) {
    const member = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: user.lastWorkspaceId,
          userId,
        },
      },
    });
    if (member) return user.lastWorkspaceId;
  }
  const first = await prisma.workspaceMember.findFirst({
    where: { userId },
    select: { workspaceId: true },
    orderBy: { workspaceId: "asc" },
  });
  return first?.workspaceId ?? null;
}

export async function requireWorkspaceForUser(
  userId: string,
): Promise<{ workspaceId: string }> {
  const workspaceId = await resolveWorkspaceId(userId);
  if (!workspaceId) {
    redirect("/settings");
  }
  return { workspaceId };
}

export async function requireWorkspaceMembership(
  userId: string,
  workspaceId: string,
  minRole?: WorkspaceRole,
): Promise<void> {
  const member = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
    select: { role: true },
  });
  if (!member) {
    redirect("/dashboard");
  }
  if (!minRole) return;
  const rank: Record<WorkspaceRole, number> = {
    MEMBER: 0,
    ADMIN: 1,
    OWNER: 2,
  };
  if (rank[member.role] < rank[minRole]) {
    redirect("/dashboard");
  }
}

export async function requireProjectForUser(
  userId: string,
  projectId: string,
): Promise<Project> {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      workspace: {
        members: { some: { userId } },
      },
    },
  });
  if (!project) {
    redirect("/projects");
  }
  return project;
}
