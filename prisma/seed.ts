import "dotenv/config";
import bcrypt from "bcryptjs";
import {
  TaskPriority,
  TaskStatus,
} from "../src/generated/prisma/client";
import { prisma } from "../src/server/db";

async function main(): Promise<void> {
  const emailDemo = "demo@example.com";
  const emailSecond = "second@example.com";
  const password = await bcrypt.hash("password123", 12);

  const existing = await prisma.user.findUnique({
    where: { email: emailDemo },
  });
  if (existing) {
    console.log("Seed skipped — demo user already exists.");
    return;
  }

  const user = await prisma.user.create({
    data: {
      name: "Demo User",
      email: emailDemo,
      hashedPassword: password,
    },
  });

  const workspace = await prisma.workspace.create({
    data: {
      name: "Demo Workspace",
      slug: `demo-workspace-${Date.now()}`,
      ownerId: user.id,
      members: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastWorkspaceId: workspace.id },
  });

  const user2 = await prisma.user.create({
    data: {
      name: "Teammate",
      email: emailSecond,
      hashedPassword: password,
    },
  });

  await prisma.workspaceMember.create({
    data: {
      workspaceId: workspace.id,
      userId: user2.id,
      role: "MEMBER",
    },
  });

  const tagDesign = await prisma.tag.create({
    data: {
      name: "design",
      color: "#a855f7",
      workspaceId: workspace.id,
    },
  });

  const tagBackend = await prisma.tag.create({
    data: {
      name: "backend",
      color: "#22c55e",
      workspaceId: workspace.id,
    },
  });

  const project = await prisma.project.create({
    data: {
      name: "Launch website",
      description: "Marketing site refresh",
      color: "#6366f1",
      workspaceId: workspace.id,
      createdById: user.id,
      projectMembers: {
        create: [
          { userId: user.id, role: "OWNER" },
          { userId: user2.id, role: "MEMBER" },
        ],
      },
    },
  });

  const t1 = await prisma.task.create({
    data: {
      title: "Draft hero copy",
      description: "Headline + subhead for homepage",
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      position: 1000,
      projectId: project.id,
      createdById: user.id,
      assigneeId: user.id,
      tags: { create: [{ tagId: tagDesign.id }] },
    },
  });

  await prisma.task.create({
    data: {
      title: "Wire API endpoints",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      position: 1000,
      projectId: project.id,
      createdById: user.id,
      assigneeId: user2.id,
      tags: { create: [{ tagId: tagBackend.id }] },
    },
  });

  await prisma.task.create({
    data: {
      title: "Setup CI pipeline",
      status: TaskStatus.DONE,
      priority: TaskPriority.LOW,
      position: 1000,
      projectId: project.id,
      createdById: user.id,
    },
  });

  await prisma.comment.create({
    data: {
      taskId: t1.id,
      authorId: user2.id,
      content: "Can we shorten the headline?",
    },
  });

  console.log("Seed OK — demo@example.com / password123");
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
