"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function CollapsedProjectItem({ project }: { project: { id: string; name: string } }) {
  const pathname = usePathname();
  const href = `/projects/${project.id}`;
  const isActive = pathname.startsWith(href);
  const initial = project.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            href={href}
            aria-label={project.name}
            className={cn(
              "flex size-9 items-center justify-center rounded-full text-sm font-medium",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "bg-sidebar-accent/40 text-sidebar-foreground hover:bg-sidebar-accent/60",
            )}
          />
        }
      >
        {initial}
      </TooltipTrigger>
      <TooltipContent side="right">{project.name}</TooltipContent>
    </Tooltip>
  );
}
