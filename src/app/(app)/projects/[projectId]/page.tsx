import { notFound, redirect } from "next/navigation";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { AddFiscalYearDialog } from "@/components/sidebar/add-fiscal-year-dialog";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const userId = await requireUserId();
  const { projectId } = await params;

  const project = await db.project.findFirst({
    where: { id: projectId, userId },
    include: { fiscalYears: { orderBy: { year: "desc" }, take: 1 } },
  });

  if (!project) {
    notFound();
  }

  const latestFiscalYear = project.fiscalYears[0];
  if (latestFiscalYear) {
    redirect(`/projects/${project.id}/years/${latestFiscalYear.id}`);
  }

  return (
    <div className="flex flex-1 flex-col gap-2 p-8">
      <h1 className="text-2xl font-semibold text-foreground">{project.name}</h1>
      <p className="text-sm text-muted-foreground">Company: {project.companyName}</p>
      <p className="max-w-md text-sm text-muted-foreground">
        This project has no fiscal years yet.
      </p>
      <div className="mt-2">
        <AddFiscalYearDialog projectId={project.id} />
      </div>
    </div>
  );
}
