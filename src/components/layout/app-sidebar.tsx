"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  FolderKanban,
  LayoutDashboard,
  LineChart,
  Settings,
  Sparkles,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/reports", label: "Reports", icon: LineChart },
  { href: "/projects/import", label: "Import", icon: Upload },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppSidebar(props: {
  readonly workspaces: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly activeWorkspaceId: string | null;
}) {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-64 flex-col border-r border-border bg-card">
      <div className="flex h-16 items-center gap-2 border-b border-border px-4">
        <Sparkles className="h-8 w-8 text-primary" />
        <span className="font-semibold tracking-tight">FlowBoard</span>
      </div>
      <div className="p-4">
        <WorkspaceSwitcher
          workspaces={props.workspaces}
          activeWorkspaceId={props.activeWorkspaceId}
        />
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-2 pb-4">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto border-t border-border p-4 text-xs text-muted-foreground">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4" />
          Built with Next.js & Prisma
        </p>
      </div>
    </aside>
  );
}
