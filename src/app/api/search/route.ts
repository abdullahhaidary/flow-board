import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/server/db";

export async function GET(req: Request): Promise<Response> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ projects: [], tasks: [] });
  }

  const ws = await prisma.workspaceMember.findMany({
    where: { userId },
    select: { workspaceId: true },
  });
  const workspaceIds = ws.map((w) => w.workspaceId);
  if (workspaceIds.length === 0) {
    return NextResponse.json({ projects: [], tasks: [] });
  }

  const projects = await prisma.project.findMany({
    where: {
      workspaceId: { in: workspaceIds },
      OR: [{ name: { contains: q } }, { description: { contains: q } }],
    },
    take: 12,
    select: {
      id: true,
      name: true,
      color: true,
    },
  });

  const tasks = await prisma.task.findMany({
    where: {
      project: { workspaceId: { in: workspaceIds } },
      OR: [{ title: { contains: q } }, { description: { contains: q } }],
    },
    take: 18,
    select: {
      id: true,
      title: true,
      projectId: true,
      project: { select: { name: true } },
    },
  });

  return NextResponse.json({ projects, tasks });
}
