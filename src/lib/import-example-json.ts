/** Example payload for Project JSON import (v1). Keep in sync with README / UI. */
export const PROJECT_IMPORT_EXAMPLE_JSON = `{
  "version": 1,
  "project": {
    "name": "Website Redesign",
    "description": "Q1 brand refresh",
    "color": "#6366f1",
    "dueDate": "2025-12-31",
    "status": "ACTIVE"
  },
  "groups": [
    { "name": "Marketing", "color": "#ec4899" },
    { "name": "Engineering", "color": "#3b82f6" }
  ],
  "tags": [
    { "name": "design", "color": "#ec4899" },
    { "name": "backend", "color": "#3b82f6" }
  ],
  "tasks": [
    {
      "title": "Low-fi wireframes",
      "description": "Sketch the homepage and pricing page",
      "status": "TODO",
      "priority": "HIGH",
      "dueDate": "2025-06-01",
      "estimatedEndDate": "2025-06-15",
      "group": "Marketing",
      "assigneeEmail": "alice@example.com",
      "tags": ["design"],
      "comments": [
        {
          "authorEmail": "bob@example.com",
          "body": "Looking forward to this",
          "createdAt": "2025-05-10T10:00:00Z"
        }
      ]
    },
    {
      "title": "Set up CI",
      "status": "DONE",
      "priority": "MEDIUM",
      "group": "Engineering",
      "tags": ["backend"]
    }
  ]
}`;
