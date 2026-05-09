import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import {
  ALLOWED_COMMENT_IMAGE_MIMES,
  MAX_COMMENT_IMAGE_BYTES,
  ensureCommentUploadDir,
  absolutePathForStorageKey,
  newCommentImageStorageKey,
} from "@/lib/comment-uploads";

export const runtime = "nodejs";

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ taskId: string }> },
): Promise<Response> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await ctx.params;

  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      project: {
        workspace: { members: { some: { userId } } },
      },
    },
    select: { id: true, projectId: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await _req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  const mimeType = file.type || "application/octet-stream";
  if (!ALLOWED_COMMENT_IMAGE_MIMES.has(mimeType)) {
    return NextResponse.json(
      { error: "Unsupported image type" },
      { status: 400 },
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length > MAX_COMMENT_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "File too large (max 5 MB)" },
      { status: 400 },
    );
  }

  const storageKey = newCommentImageStorageKey(mimeType);
  if (!storageKey) {
    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  }

  await ensureCommentUploadDir();
  const dest = absolutePathForStorageKey(storageKey);
  await fs.writeFile(dest, buf);

  return NextResponse.json({
    storageKey,
    fileName: file.name || "image",
    mimeType,
    sizeBytes: buf.length,
  });
}
