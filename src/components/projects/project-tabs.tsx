"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarDays,
  Columns3,
  HeartPulse,
  Inbox,
  List,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: (id: string) => `/projects/${id}`, label: "Board", icon: Columns3 },
  { href: (id: string) => `/projects/${id}/list`, label: "List", icon: List },
  { href: (id: string) => `/projects/${id}/drafts`, label: "Drafts", icon: Inbox },
  {
    href: (id: string) => `/projects/${id}/calendar`,
    label: "Calendar",
    icon: CalendarDays,
  },
  {
    href: (id: string) => `/projects/${id}/activity`,
    label: "Activity",
    icon: Activity,
  },
  {
    href: (id: string) => `/projects/${id}/charts`,
    label: "Charts",
    icon: BarChart3,
  },
  {
    href: (id: string) => `/projects/${id}/condition`,
    label: "Condition",
    icon: HeartPulse,
  },
  {
    href: (id: string) => `/projects/${id}/settings`,
    label: "Settings",
    icon: Settings,
  },
] as const;

export function ProjectTabs(props: {
  readonly projectId: string;
  readonly title: string;
  readonly color: string;
}) {
  const pathname = usePathname();

  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-border pb-4 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-3">
        <span
          className="h-12 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: props.color }}
        />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{props.title}</h1>
          <p className="text-sm text-muted-foreground">Project workspace</p>
        </div>
      </div>
      <nav className="flex flex-wrap gap-1">
        {tabs.map(({ href, label, icon: Icon }) => {
          const path = href(props.projectId);
          const boardBase = `/projects/${props.projectId}`;
          const active =
            label === "Board"
              ? pathname === boardBase ||
                pathname === `${boardBase}/` ||
                pathname.startsWith(`${boardBase}/tasks/`)
              : pathname === path || pathname.startsWith(`${path}/`);
          return (
            <Link
              key={label}
              href={path}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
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
    </div>
  );
}
