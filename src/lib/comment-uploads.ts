import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

/** Relative to process.cwd(); images for task comment attachments (local disk). */
export const COMMENT_UPLOAD_SUBDIR = "data/comment-uploads";

export function commentUploadRootAbs(): string {
  return path.join(process.cwd(), COMMENT_UPLOAD_SUBDIR);
}

const MIME_TO_EXT: Readonly<Record<string, string>> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export const ALLOWED_COMMENT_IMAGE_MIMES = new Set<string>(
  Object.keys(MIME_TO_EXT),
);

export const MAX_COMMENT_IMAGE_BYTES = 5 * 1024 * 1024;

export function extForCommentImageMime(mime: string): string | undefined {
  return MIME_TO_EXT[mime];
}

export async function ensureCommentUploadDir(): Promise<void> {
  await fs.mkdir(commentUploadRootAbs(), { recursive: true });
}

/** Opaque filename only (no path segments). */
export function newCommentImageStorageKey(mimeType: string): string | null {
  const ext = extForCommentImageMime(mimeType);
  if (!ext) return null;
  return `${randomUUID()}${ext}`;
}

export function absolutePathForStorageKey(storageKey: string): string {
  const base = path.basename(storageKey);
  if (base !== storageKey || base.includes("..")) {
    throw new Error("Invalid storage key");
  }
  return path.join(commentUploadRootAbs(), base);
}

export async function assertStoredFileExists(storageKey: string): Promise<boolean> {
  try {
    const p = absolutePathForStorageKey(storageKey);
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}
