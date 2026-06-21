"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, LogOutIcon, SettingsIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NewProjectDialog } from "@/components/sidebar/new-project-dialog";
import { ProjectItem } from "@/components/sidebar/project-item";
import { CollapsedProjectItem } from "@/components/sidebar/collapsed-project-item";
import { UserMenu } from "@/components/sidebar/user-menu";
import { logoutAction } from "@/lib/actions/auth";

const STORAGE_KEY = "ghg-calc:sidebar-collapsed";

type ProjectSummary = {
  id: string;
  name: string;
  fiscalYears: { id: string; year: number }[];
};

export function Sidebar({
  projects,
  userEmail,
}: {
  projects: ProjectSummary[];
  userEmail: string;
}) {
  // Starts expanded (matches the server-rendered HTML) and flips after mount once we can read
  // localStorage — reading it in a lazy useState initializer instead would make the client's
  // first render disagree with the SSR'd markup and trigger a hydration mismatch. This is the
  // "synchronize with an external system" case the lint rule's own docs carve out as valid.
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    // No explicit preference yet: default to collapsed on narrow viewports rather than eating
    // most of the screen on a phone-width device.
    const next = stored !== null ? stored === "true" : window.innerWidth < 768;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(next);
  }, []);

  function toggle() {
    setCollapsed((current) => {
      const next = !current;
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }

  if (collapsed) {
    return (
      <aside className="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-sidebar-border bg-sidebar py-3 text-sidebar-foreground">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button variant="ghost" size="icon-sm" aria-label="Expand sidebar" onClick={toggle} />
            }
          >
            <ChevronRightIcon />
          </TooltipTrigger>
          <TooltipContent side="right">Expand sidebar</TooltipContent>
        </Tooltip>

        <NewProjectDialog iconOnly />

        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto py-1">
          {projects.map((project) => (
            <CollapsedProjectItem key={project.id} project={project} />
          ))}
        </nav>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Settings"
                render={<Link href="/settings" />}
                nativeButton={false}
              />
            }
          >
            <SettingsIcon />
          </TooltipTrigger>
          <TooltipContent side="right">Settings</TooltipContent>
        </Tooltip>

        <form action={logoutAction}>
          <Tooltip>
            <TooltipTrigger render={<Button type="submit" variant="ghost" size="icon-sm" aria-label="Log out" />}>
              <LogOutIcon />
            </TooltipTrigger>
            <TooltipContent side="right">Log out</TooltipContent>
          </Tooltip>
        </form>
      </aside>
    );
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex flex-col gap-3 p-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-semibold">GHG Calculator</span>
          <Button variant="ghost" size="icon-xs" aria-label="Collapse sidebar" onClick={toggle}>
            <ChevronLeftIcon />
          </Button>
        </div>
        <NewProjectDialog />
      </div>
      <nav className="flex-1 overflow-y-auto px-2">
        {projects.length === 0 ? (
          <p className="px-2 py-4 text-sm text-sidebar-foreground/60">No projects yet.</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {projects.map((project) => (
              <li key={project.id}>
                <ProjectItem project={project} />
              </li>
            ))}
          </ul>
        )}
      </nav>
      <UserMenu email={userEmail} />
    </aside>
  );
}
