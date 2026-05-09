import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { requireSessionUser } from "@/server/auth-context";
import { ProjectBoardClient } from "@/components/projects/project-board-client";
import type {
  TaskBoardGroup,
  TaskBoardTask,
} from "@/components/kanban/task-board-types";

export default async function ProjectBoardPage({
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
    select: {
      id: true,
      workspaceId: true,
      tasks: {
        include: {
          tags: { include: { tag: true } },
          assignee: { select: { id: true, name: true, image: true } },
        },
        orderBy: [{ status: "asc" }, { position: "asc" }],
      },
    },
  });

  if (!project) {
    notFound();
  }

  const taskGroups = await prisma.taskGroup.findMany({
    where: { projectId: project.id },
    orderBy: { position: "asc" },
    select: { id: true, name: true, color: true, position: true },
  });

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: project.workspaceId },
    include: { user: { select: { id: true, name: true } } },
  });

  const tags = await prisma.tag.findMany({
    where: { workspaceId: project.workspaceId },
    orderBy: { name: "asc" },
  });

  const commentsRaw = await prisma.comment.findMany({
    where: { task: { projectId: project.id } },
    include: { author: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });

  const commentsByTaskId: Record<
    string,
    Array<{
      id: string;
      content: string;
      createdAt: string;
      author: { name: string };
    }>
  > = {};

  for (const c of commentsRaw) {
    const list = commentsByTaskId[c.taskId] ?? [];
    list.push({
      id: c.id,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
      author: { name: c.author.name },
    });
    commentsByTaskId[c.taskId] = list;
  }

  const boardGroups: TaskBoardGroup[] = taskGroups.map((g) => ({
    id: g.id,
    name: g.name,
    color: g.color,
    position: g.position,
  }));

  const initialTasks: TaskBoardTask[] = project.tasks.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate,
    estimatedEndDate: t.estimatedEndDate,
    forecastEndDate: t.forecastEndDate,
    startedAt: t.startedAt,
    completedAt: t.completedAt,
    position: t.position,
    groupId: t.groupId,
    tags: t.tags.map((x) => ({
      tag: {
        id: x.tag.id,
        name: x.tag.name,
        color: x.tag.color,
      },
    })),
    assignee: t.assignee,
  }));

  return (
    <ProjectBoardClient
      projectId={project.id}
      groups={boardGroups}
      initialTasks={initialTasks}
      members={members.map((m) => ({
        id: m.user.id,
        name: m.user.name,
      }))}
      tags={tags.map((t) => ({
        id: t.id,
        name: t.name,
        color: t.color,
      }))}
      commentsByTaskId={commentsByTaskId}
    />
  );
}
