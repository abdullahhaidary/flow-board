import test from "node:test";
import assert from "node:assert/strict";
import { buildTaskProfileWhere } from "@/lib/task-profile-query";

test("buildTaskProfileWhere enforces task, project, and membership guards", () => {
  assert.deepEqual(buildTaskProfileWhere("task_a", "project_b", "user_c"), {
    id: "task_a",
    projectId: "project_b",
    project: {
      workspace: {
        members: {
          some: {
            userId: "user_c",
          },
        },
      },
    },
  });
});
