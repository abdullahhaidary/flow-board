"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import {
  ProjectStatus,
  TaskStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import {
  importTaskSchema,
  projectImportSchema,
  type ImportSummary,
} from "@/lib/validators/import";
import { initialStatusTimestamps } from "@/lib/task-status-dates";
import { failure, success, type ActionResult } from "@/lib/action-result";
import {
  requireSessionUser,
  requireWorkspaceForUser,
  requireWorkspaceMembership,
} from "@/server/auth-context";
const TAG_PALETTE = [
  "#6366f1",
  "#ec4899",
  "#22c55e",
  "#f59e0b",
  "#3b82f6",
  "#a855f7",
  "#14b8a6",
  "#ef4444",
] as const;

function deterministicTagColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TAG_PALETTE[h % TAG_PALETTE.length];
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const importModeSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("createNew"),
    payload: projectImportSchema,
    overrideName: z.string().trim().min(1).max(200).optional(),
  }),
  z.object({
    kind: z.literal("intoExisting"),
    projectId: z.string().cuid(),
    payload: projectImportSchema,
    renameTo: z.string().trim().min(1).max(200).optional(),
  }),
]);

function collectEmailsFromPayload(
  payload: z.infer<typeof projectImportSchema>,
): readonly string[] {
  const set = new Set<string>();
  for (const task of payload.tasks) {
    if (task.assigneeEmail) {
      set.add(normalizeEmail(task.assigneeEmail));
    }
    for (const c of task.comments ?? []) {
      if (c.authorEmail) {
        set.add(normalizeEmail(c.authorEmail));
      }
    }
  }
  return [...set];
}

function collectTagNamesFromPayload(
  payload: z.infer<typeof projectImportSchema>,
): readonly string[] {
  const byLower = new Map<string, string>();
  for (const t of payload.tags ?? []) {
    const key = t.name.trim().toLowerCase();
    if (!byLower.has(key)) {
      byLower.set(key, t.name.trim());
    }
  }
  for (const task of payload.tasks) {
    for (const n of task.tags ?? []) {
      const key = n.trim().toLowerCase();
      if (!byLower.has(key)) {
        byLower.set(key, n.trim());
      }
    }
  }
  return [...byLower.values()];
}

function collectGroupNamesOrdered(
  payload: z.infer<typeof projectImportSchema>,
): readonly string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();
  for (const g of payload.groups ?? []) {
    const key = g.name.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      ordered.push(g.name.trim());
    }
  }
  for (const task of payload.tasks) {
    if (task.group) {
      const key = task.group.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push(task.group.trim());
      }
    }
  }
  return ordered;
}

function resolveImportTaskTimestamps(
  status: TaskStatus,
  row: z.infer<typeof importTaskSchema>,
  now: Date,
): Readonly<{ startedAt: Date | null; completedAt: Date | null }> {
  const explicitStarted = row.startedAt !== undefined;
  const explicitCompleted = row.completedAt !== undefined;
  if (!explicitStarted && !explicitCompleted) {
    const auto = initialStatusTimestamps(status, now);
    return {
      startedAt: auto.startedAt ?? null,
      completedAt: auto.completedAt ?? null,
    };
  }
  let startedAt: Date | null = row.startedAt ?? null;
  let completedAt: Date | null = row.completedAt ?? null;
  const auto = initialStatusTimestamps(status, now);
  if (startedAt === null && auto.startedAt) {
    startedAt = auto.startedAt;
  }
  if (completedAt === null && auto.completedAt) {
    completedAt = auto.completedAt;
  }
  return { startedAt, completedAt };
}

export async function importProjectAction(
  mode: unknown,
): Promise<ActionResult<ImportSummary>> {
  const user = await requireSessionUser();
  const { workspaceId } = await requireWorkspaceForUser(user.id);

  const parsedMode = importModeSchema.safeParse(mode);
  if (!parsedMode.success) {
    return failure("Validation failed", parsedMode.error.flatten()
      .fieldErrors as Record<string, string[]>);
  }

  const m = parsedMode.data;

  if (m.kind === "createNew" && !m.payload.project) {
    return failure(
      "When creating a new project, the JSON must include a top-level \"project\" object with at least a name.",
    );
  }

  await requireWorkspaceMembership(user.id, workspaceId);

  const warnings: string[] = [];
  let tasksCreated = 0;
  let tagsCreated = 0;
  let groupsCreated = 0;
  let commentsCreated = 0;
  let membersAdded = 0;

  try {
    const result = await prisma.$transaction(async (tx) => {
      let projectId: string;

      if (m.kind === "createNew") {
        const p = m.payload.project!;
        const project = await tx.project.create({
          data: {
            name: m.overrideName ?? p.name,
            description: p.description ?? null,
            color: p.color ?? "#6366f1",
            workspaceId,
            createdById: user.id,
            dueDate: p.dueDate ?? null,
            status: p.status ?? ProjectStatus.ACTIVE,
            projectMembers: {
              create: { userId: user.id, role: "OWNER" },
            },
          },
        });
        projectId = project.id;

        await tx.activity.create({
          data: {
            type: "PROJECT_CREATED",
            payload: { name: project.name } as Prisma.InputJsonValue,
            actorId: user.id,
            projectId: project.id,
          },
        });
      } else {
        const existing = await tx.project.findFirst({
          where: { id: m.projectId, workspaceId },
        });
        if (!existing) {
          throw new Error("PROJECT_NOT_FOUND");
        }
        projectId = existing.id;
        if (m.renameTo) {
          await tx.project.update({
            where: { id: projectId },
            data: { name: m.renameTo },
          });
        }
      }

      const existingTags = await tx.tag.findMany({
        where: { workspaceId },
        select: { id: true, name: true },
      });
      const tagByLower = new Map<string, { readonly id: string; readonly name: string }>();
      for (const t of existingTags) {
        tagByLower.set(t.name.toLowerCase(), t);
      }

      const declColorByLower = new Map<string, string>();
      for (const d of m.payload.tags ?? []) {
        declColorByLower.set(d.name.trim().toLowerCase(), d.color ?? deterministicTagColor(d.name));
      }

      const namesToEnsure = collectTagNamesFromPayload(m.payload);
      const tagIdByLower = new Map<string, string>();

      for (const rawName of namesToEnsure) {
        const key = rawName.toLowerCase();
        const existing = tagByLower.get(key);
        if (existing) {
          tagIdByLower.set(key, existing.id);
          continue;
        }

        const color =
          declColorByLower.get(key) ?? deterministicTagColor(rawName);

        const created = await tx.tag.create({
          data: {
            name: rawName,
            color,
            workspaceId,
          },
        });
        tagByLower.set(key, { id: created.id, name: created.name });
        tagIdByLower.set(key, created.id);
        tagsCreated += 1;

        await tx.activity.create({
          data: {
            type: "TAG_CREATED",
            payload: { tagName: created.name, color: created.color } as Prisma.InputJsonValue,
            actorId: user.id,
            projectId,
          },
        });
      }

      const declGroupColorByLower = new Map<string, string>();
      for (const d of m.payload.groups ?? []) {
        declGroupColorByLower.set(
          d.name.trim().toLowerCase(),
          d.color ?? deterministicTagColor(d.name),
        );
      }

      const existingProjGroups = await tx.taskGroup.findMany({
        where: { projectId },
        select: { id: true, name: true },
      });
      const groupByLower = new Map<
        string,
        { readonly id: string; readonly name: string }
      >();
      for (const g of existingProjGroups) {
        groupByLower.set(g.name.toLowerCase(), g);
      }

      const orderedGroupNames = collectGroupNamesOrdered(m.payload);
      const groupIdByLower = new Map<string, string>();

      let nextGroupPos =
        (
          await tx.taskGroup.aggregate({
            where: { projectId },
            _max: { position: true },
          })
        )._max.position ?? 0;

      for (const rawName of orderedGroupNames) {
        const key = rawName.toLowerCase();
        const groupExisting = groupByLower.get(key);
        if (groupExisting) {
          groupIdByLower.set(key, groupExisting.id);
          continue;
        }

        nextGroupPos += 1000;
        const color =
          declGroupColorByLower.get(key) ?? deterministicTagColor(rawName);

        const createdGroup = await tx.taskGroup.create({
          data: {
            name: rawName,
            color,
            position: nextGroupPos,
            projectId,
          },
        });
        groupByLower.set(key, {
          id: createdGroup.id,
          name: createdGroup.name,
        });
        groupIdByLower.set(key, createdGroup.id);
        groupsCreated += 1;
      }

      const emailsNeeded = collectEmailsFromPayload(m.payload);
      const uniqueEmails = [...new Set(emailsNeeded)];

      const usersFound =
        uniqueEmails.length === 0
          ? []
          : await tx.$queryRaw<Array<{ id: string; email: string }>>(
              Prisma.sql`
                SELECT id, email FROM User
                WHERE LOWER(email) IN (${Prisma.join(uniqueEmails)})
              `,
            );

      const emailToUserId = new Map<string, string>();
      for (const u of usersFound) {
        emailToUserId.set(normalizeEmail(u.email), u.id);
      }

      for (const e of uniqueEmails) {
        if (!emailToUserId.has(e)) {
          warnings.push(`No user account for ${e}; assignees/comments fall back where needed.`);
        }
      }

      const workspaceMemberIds = new Set(
        (
          await tx.workspaceMember.findMany({
            where: { workspaceId },
            select: { userId: true },
          })
        ).map((x) => x.userId),
      );

      const projectMemberIds = new Set(
        (
          await tx.projectMember.findMany({
            where: { projectId },
            select: { userId: true },
          })
        ).map((x) => x.userId),
      );

      const informedWorkspaceAdds = new Set<string>();
      const informedProjectAdds = new Set<string>();

      for (const e of uniqueEmails) {
        const uid = emailToUserId.get(e);
        if (!uid) continue;

        if (!workspaceMemberIds.has(uid)) {
          await tx.workspaceMember.create({
            data: {
              workspaceId,
              userId: uid,
              role: "MEMBER",
            },
          });
          workspaceMemberIds.add(uid);
          membersAdded += 1;
          if (!informedWorkspaceAdds.has(uid)) {
            informedWorkspaceAdds.add(uid);
            warnings.push(`Added ${e} to this workspace as a member.`);
          }
        }

        if (!projectMemberIds.has(uid)) {
          await tx.projectMember.create({
            data: {
              projectId,
              userId: uid,
              role: "MEMBER",
            },
          });
          projectMemberIds.add(uid);
          membersAdded += 1;
          if (!informedProjectAdds.has(uid)) {
            informedProjectAdds.add(uid);
            warnings.push(`Added ${e} to this project as a member.`);
          }
        }
      }

      const statusKeys = [
        TaskStatus.TODO,
        TaskStatus.IN_PROGRESS,
        TaskStatus.DONE,
      ] as const;
      const nextPosition = new Map<TaskStatus, number>();
      for (const st of statusKeys) {
        const agg = await tx.task.aggregate({
          where: { projectId, status: st },
          _max: { position: true },
        });
        nextPosition.set(st, agg._max.position ?? 0);
      }

      function bumpPosition(st: TaskStatus): number {
        const cur = nextPosition.get(st) ?? 0;
        const n = cur + 1000;
        nextPosition.set(st, n);
        return n;
      }

      for (const taskRow of m.payload.tasks) {
        const st = taskRow.status ?? TaskStatus.TODO;
        const position = bumpPosition(st);
        const nowTask = new Date();

        let assigneeId: string | null = null;
        if (taskRow.assigneeEmail) {
          const uid = emailToUserId.get(normalizeEmail(taskRow.assigneeEmail));
          if (uid) assigneeId = uid;
        }

        const ts = resolveImportTaskTimestamps(st, taskRow, nowTask);

        let groupId: string | null = null;
        if (taskRow.group) {
          const gid = groupIdByLower.get(taskRow.group.trim().toLowerCase());
          if (gid) groupId = gid;
        }

        const estimatedEndDate =
          taskRow.estimatedEndDate === undefined
            ? null
            : taskRow.estimatedEndDate;

        const task = await tx.task.create({
          data: {
            title: taskRow.title,
            description: taskRow.description ?? null,
            status: st,
            priority: taskRow.priority ?? undefined,
            dueDate: taskRow.dueDate ?? null,
            estimatedEndDate,
            startedAt: ts.startedAt,
            completedAt: ts.completedAt,
            assigneeId,
            groupId,
            position,
            projectId,
            createdById: user.id,
            tags:
              taskRow.tags && taskRow.tags.length > 0
                ? {
                    create: taskRow.tags.map((name) => ({
                      tagId: tagIdByLower.get(name.trim().toLowerCase())!,
                    })),
                  }
                : undefined,
          },
        });
        tasksCreated += 1;

        await tx.activity.create({
          data: {
            type: "TASK_CREATED",
            payload: { title: task.title } as Prisma.InputJsonValue,
            actorId: user.id,
            projectId,
            taskId: task.id,
          },
        });

        for (const c of taskRow.comments ?? []) {
          const authorId =
            c.authorEmail && emailToUserId.has(normalizeEmail(c.authorEmail))
              ? emailToUserId.get(normalizeEmail(c.authorEmail))!
              : user.id;
          if (
            c.authorEmail &&
            !emailToUserId.has(normalizeEmail(c.authorEmail))
          ) {
            warnings.push(
              `Comment on "${taskRow.title}": unknown author ${c.authorEmail}; attributed to you.`,
            );
          }

          await tx.comment.create({
            data: {
              content: c.body,
              taskId: task.id,
              authorId,
              createdAt: c.createdAt ?? undefined,
            },
          });
          commentsCreated += 1;

          await tx.activity.create({
            data: {
              type: "COMMENT_ADDED",
              payload: { title: task.title } as Prisma.InputJsonValue,
              actorId: authorId,
              projectId,
              taskId: task.id,
            },
          });
        }
      }

      const projectRow = await tx.project.findUnique({
        where: { id: projectId },
        select: { name: true },
      });

      if (projectRow) {
        await tx.activity.create({
          data: {
            type: "PROJECT_UPDATED",
            payload: { name: projectRow.name } as Prisma.InputJsonValue,
            actorId: user.id,
            projectId,
          },
        });
      }

      return projectId;
    });

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    revalidatePath(`/projects/${result}`);

    const summary: ImportSummary = {
      projectId: result,
      tasksCreated,
      tagsCreated,
      groupsCreated,
      commentsCreated,
      membersAdded,
      warnings,
    };

    return success(summary);
  } catch (e) {
    if (e instanceof Error && e.message === "PROJECT_NOT_FOUND") {
      return failure("Project not found or not in this workspace.");
    }
    throw e;
  }
}
