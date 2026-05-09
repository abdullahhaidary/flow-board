import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import {
  requireSessionUser,
  resolveWorkspaceId,
} from "@/server/auth-context";
import { prisma } from "@/server/db";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireSessionUser();
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: user.id },
    include: {
      workspace: { select: { id: true, name: true } },
    },
    orderBy: { workspace: { name: "asc" } },
  });
  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
  }));
  const activeWorkspaceId = await resolveWorkspaceId(user.id);

  return (
    <div className="flex min-h-screen">
      <AppSidebar
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
      />
      <div className="flex min-h-screen flex-1 flex-col">
        <AppHeader
          user={{
            name: user.name,
            email: user.email,
            image: user.image,
          }}
        />
        <main className="flex-1 bg-background p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
