import { NewProjectDialog } from "@/components/sidebar/new-project-dialog";
import { ProjectItem } from "@/components/sidebar/project-item";
import { UserMenu } from "@/components/sidebar/user-menu";

export function Sidebar({
  projects,
  userEmail,
}: {
  projects: { id: string; name: string; fiscalYears: { id: string; year: number }[] }[];
  userEmail: string;
}) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex flex-col gap-3 p-3">
        <span className="px-1 text-sm font-semibold">GHG Calculator</span>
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
