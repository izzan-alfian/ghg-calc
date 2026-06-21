import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { buildProjectExportRows, rowsToCsv } from "@/lib/export/csv";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const userId = await requireUserId();
  const { projectId } = await params;

  const project = await db.project.findFirst({ where: { id: projectId, userId } });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const rows = await buildProjectExportRows(projectId);
  const csv = rowsToCsv(rows);

  const filename = `${slugify(project.companyName)}-${project.id}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";
}
