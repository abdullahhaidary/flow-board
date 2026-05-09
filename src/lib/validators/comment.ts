import { z } from "zod";

/** Metadata returned by POST /api/tasks/[taskId]/comment-files — server must verify files on disk. */
export const commentAttachmentInputSchema = z.object({
  storageKey: z.string().min(1).max(300),
  fileName: z.string().trim().min(1).max(500),
  mimeType: z.string().min(1).max(200),
  sizeBytes: z.number().int().positive().max(6 * 1024 * 1024),
});

export const createCommentSchema = z.object({
  taskId: z.string().cuid(),
  content: z.string().trim().min(1, "Comment cannot be empty").max(8000),
  attachments: z.array(commentAttachmentInputSchema).max(10).optional(),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
