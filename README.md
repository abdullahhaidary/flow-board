# FlowBoard — Project management

Next.js App Router app with MySQL (Prisma), NextAuth credentials, Kanban (drag-and-drop), calendar, comments, tags, activity feed, dashboard, search, and dark mode.

## Prerequisites

- Node.js 20+
- MySQL 8+ reachable at `127.0.0.1:3306`
- Database user (see `.env`) with rights to create/use database `project_management`

## Setup

1. **Create database**

   ```bash
   mysql -u baheer_user -h 127.0.0.1 -P 3306 -e 'CREATE DATABASE IF NOT EXISTS project_management;'
   ```

2. **Environment**

   Copy `.env.example` to `.env` and set:

   - `DATABASE_URL` — e.g. `mysql://baheer_user@127.0.0.1:3306/project_management`
   - `NEXTAUTH_SECRET` — `openssl rand -base64 32`
   - `NEXTAUTH_URL` — e.g. `http://localhost:3000`

3. **Install & migrate**

   ```bash
   npm install
   npx prisma migrate dev
   ```

4. **Seed (optional)**

   ```bash
   npm run db:seed
   ```

   Creates demo users:

   - `demo@example.com` / `password123`
   - `second@example.com` / `password123`

5. **Run**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Import projects (JSON)

Use **Projects → Import** (`/projects/import`) to paste JSON or upload a `.json` file.

- **Format**: `version: 1`, optional `project`, optional `groups`, optional `tags`, required `tasks`.
- **Create new project**: include a top-level `project` object (`name`, optional `description`, `color`, `dueDate`, `status`). Optional UI field **Override project name** replaces `project.name`.
- **Import into existing**: pick the target; optional **Project name** field renames the project when it differs from the current name; the JSON `project` block is ignored.
- **Groups**: optional top-level `groups` (`name`, optional `color`) and per-task `group` (string name). Missing groups are created on the project.
- **Tasks**: `title`, optional `status`, `priority`, `dueDate`, `estimatedEndDate`, optional `startedAt` / `completedAt`, `group` (name), `description`, `assigneeEmail`, `tags`, `comments` (`body`, optional `authorEmail`, `createdAt`).
- **Tags**: matched case-insensitively in the workspace; missing tags are created.
- **Emails**: assignees and comment authors are resolved by email (case-insensitive); unknown users stay unassigned / comments fall back to you; existing users can be auto-added to the workspace and project.

See [`src/lib/import-example-json.ts`](src/lib/import-example-json.ts) for a full example payload.

## Scripts

| Command            | Description           |
| ------------------ | --------------------- |
| `npm run dev`      | Dev server (Turbopack) |
| `npm run build`    | Production build      |
| `npm run start`    | Start production      |
| `npm run lint`     | ESLint                |
| `npm run db:seed`  | Seed demo data        |

## Stack

- Next.js 16, React 19, TypeScript
- Tailwind CSS 4, Radix UI primitives
- Prisma ORM 7 + MySQL (via `@prisma/adapter-mariadb` / `mariadb` driver)
- NextAuth.js v5 (credentials + JWT)
- `@dnd-kit` Kanban, `date-fns` calendar, `next-themes` dark mode

## Project structure

- `src/app/(auth)/` — login & register
- `src/app/(app)/` — authenticated shell (dashboard, projects, settings, search)
- `src/server/actions/` — server actions (mutations)
- `prisma/schema.prisma` — data model
- `src/generated/prisma` — generated Prisma client (after `prisma generate`)
# flow-board
