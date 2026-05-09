"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { slugifyBase } from "@/server/slug";
import { registerSchema } from "@/lib/validators/auth";
import { failure, success, type ActionResult } from "@/lib/action-result";
import {
  requireSessionUser,
  requireWorkspaceMembership,
} from "@/server/auth-context";

export async function registerAction(input: unknown): Promise<
  ActionResult<{ readonly userId: string }>
> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const fe = parsed.error.flatten().fieldErrors;
    return failure("Validation failed", {
      name: fe.name ?? [],
      email: fe.email ?? [],
      password: fe.password ?? [],
    });
  }

  const exists = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (exists) {
    return failure("An account with this email already exists");
  }

  const hashedPassword = await bcrypt.hash(parsed.data.password, 12);
  const slugBase = slugifyBase(`${parsed.data.name}-workspace`);
  let slug = slugBase;
  let suffix = 0;
  while (
    await prisma.workspace.findUnique({
      where: { slug },
    })
  ) {
    suffix += 1;
    slug = `${slugBase}-${suffix}`;
  }

  const userId = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        hashedPassword,
      },
    });
    const workspace = await tx.workspace.create({
      data: {
        name: `${parsed.data.name}'s Workspace`,
        slug,
        ownerId: user.id,
        members: {
          create: { userId: user.id, role: "OWNER" },
        },
      },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { lastWorkspaceId: workspace.id },
    });
    return user.id;
  });

  return success({ userId });
}

export async function switchWorkspaceAction(
  workspaceId: string,
): Promise<ActionResult<{ readonly workspaceId: string }>> {
  const user = await requireSessionUser();
  await requireWorkspaceMembership(user.id, workspaceId);
  await prisma.user.update({
    where: { id: user.id },
    data: { lastWorkspaceId: workspaceId },
  });
  revalidatePath("/", "layout");
  return success({ workspaceId });
}
