import { z } from "zod";

export const syncBoardSchema = z.object({
  projectId: z.string().cuid(),
  columns: z.object({
    TODO: z.array(z.string().cuid()),
    IN_PROGRESS: z.array(z.string().cuid()),
    DONE: z.array(z.string().cuid()),
  }),
});

export type SyncBoardInput = z.infer<typeof syncBoardSchema>;
