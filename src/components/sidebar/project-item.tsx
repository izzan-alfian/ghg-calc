"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronRightIcon, MoreHorizontalIcon, PencilIcon, TrashIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RenameProjectDialog } from "@/components/sidebar/rename-project-dialog";
import { FiscalYearItem } from "@/components/sidebar/fiscal-year-item";
import { AddFiscalYearDialog } from "@/components/sidebar/add-fiscal-year-dialog";
import { deleteProjectAction } from "@/lib/actions/projects";

type Project = {
  id: string;
  name: string;
  fiscalYears: { id: string; year: number }[];
};

export function ProjectItem({ project }: { project: Project }) {
  const pathname = usePathname();
  const projectHref = `/projects/${project.id}`;
  const isProjectActive = pathname === projectHref;
  const isChildActive = project.fiscalYears.some(
    (fy) => pathname === `${projectHref}/years/${fy.id}`,
  );

  const [manuallyExpanded, setManuallyExpanded] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const expanded = manuallyExpanded || isChildActive;

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-lg px-1 py-1.5",
          isProjectActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "hover:bg-sidebar-accent/60",
        )}
      >
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={expanded ? "Collapse fiscal years" : "Expand fiscal years"}
          onClick={() => setManuallyExpanded((value) => !value)}
        >
          <ChevronRightIcon className={cn("transition-transform", expanded && "rotate-90")} />
        </Button>
        <Link href={projectHref} className="flex-1 truncate text-sm">
          {project.name}
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                className="opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
              />
            }
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setRenameOpen(true)}>
                <PencilIcon data-icon="inline-start" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
                <TrashIcon data-icon="inline-start" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {expanded && (
        <div className="ml-4 flex flex-col gap-0.5 border-l border-sidebar-border pl-2">
          {project.fiscalYears.map((fiscalYear) => (
            <FiscalYearItem key={fiscalYear.id} projectId={project.id} fiscalYear={fiscalYear} />
          ))}
          <AddFiscalYearDialog projectId={project.id} />
        </div>
      )}

      <RenameProjectDialog
        projectId={project.id}
        currentName={project.name}
        open={renameOpen}
        onOpenChange={setRenameOpen}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{project.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the project and all of its fiscal years and emission
              records. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <form action={deleteProjectAction}>
              <input type="hidden" name="projectId" value={project.id} />
              <AlertDialogAction type="submit" variant="destructive">
                Delete
              </AlertDialogAction>
            </form>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
