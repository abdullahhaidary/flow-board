import test from "node:test";
import assert from "node:assert/strict";
import { taskProfileHref } from "@/lib/task-profile-href";

test("taskProfileHref builds stable task profile path", () => {
  assert.equal(
    taskProfileHref("proj_123", "task_456"),
    "/projects/proj_123/tasks/task_456",
  );
});
