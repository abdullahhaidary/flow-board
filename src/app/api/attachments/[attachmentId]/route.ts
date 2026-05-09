import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { absolutePathForStorageKey } from "@/lib/comment-uploads";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ attachmentId: string }> },
): Promise<Response> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { attachmentId } = await ctx.params;

  const row = await prisma.commentAttachment.findFirst({
    where: {
      id: attachmentId,
      comment: {
        task: {
          project: {
            workspace: { members: { some: { userId } } },
          },
        },
      },
    },
    select: {
      storageKey: true,
      mimeType: true,
      fileName: true,
    },
  });

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const abs = absolutePathForStorageKey(row.storageKey);
  try {
    await fs.access(abs);
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }

  const stream = createReadStream(abs);
  const webStream = Readable.toWeb(stream) as ReadableStream;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": row.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
