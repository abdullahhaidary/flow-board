"use client";

import { useRouter } from "next/navigation";
import { Building2, ChevronsUpDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { switchWorkspaceAction } from "@/server/actions/auth-actions";
import { toast } from "sonner";

export function WorkspaceSwitcher(props: {
  readonly workspaces: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
  }>;
  readonly activeWorkspaceId: string | null;
}) {
  const router = useRouter();
  const active = props.workspaces.find((w) => w.id === props.activeWorkspaceId);

  async function select(id: string) {
    const res = await switchWorkspaceAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-between gap-2 border-border"
        >
          <span className="flex items-center gap-2 truncate">
            <Building2 className="h-4 w-4 shrink-0 opacity-70" />
            <span className="truncate font-medium">
              {active?.name ?? "Workspace"}
            </span>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
        {props.workspaces.map((w) => (
          <DropdownMenuItem key={w.id} onClick={() => void select(w.id)}>
            {w.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
