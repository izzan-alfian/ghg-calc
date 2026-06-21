import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { NewProjectDialog } from "@/components/sidebar/new-project-dialog";

export default async function Home() {
  const userId = await requireUserId();
  const projectCount = await db.project.count({ where: { userId } });

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold text-foreground">
        {projectCount === 0 ? "Create your first project" : "Select a project"}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {projectCount === 0
          ? "Each project is one company's carbon accounting workspace."
          : "Pick a project from the sidebar, or start a new one."}
      </p>
      <NewProjectDialog />
    </div>
  );
}
