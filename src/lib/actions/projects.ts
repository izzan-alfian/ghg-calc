"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { DEFAULT_GWP_SET_ID } from "@/lib/constants/gwp";
import { createProjectSchema, renameProjectSchema } from "@/lib/validation/project";

export type ProjectActionState = { error?: string; success?: boolean } | undefined;

function currentYearBounds() {
  const year = new Date().getFullYear();
  return {
    year,
    startDate: new Date(Date.UTC(year, 0, 1)),
    endDate: new Date(Date.UTC(year, 11, 31)),
  };
}

export async function createProjectAction(
  _prevState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const userId = await requireUserId();

  const parsed = createProjectSchema.safeParse({
    companyName: formData.get("companyName"),
    name: formData.get("name") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { companyName, name } = parsed.data;
  const { year, startDate, endDate } = currentYearBounds();

  const project = await db.project.create({
    data: {
      userId,
      companyName,
      name: name || companyName,
      fiscalYears: {
        create: [
          {
            year,
            startDate,
            endDate,
            scopeSettings: {
              create: [
                { scope: 1, gwpSetId: DEFAULT_GWP_SET_ID },
                { scope: 2, gwpSetId: DEFAULT_GWP_SET_ID, scope2Method: "location" },
                { scope: 3, gwpSetId: DEFAULT_GWP_SET_ID },
              ],
            },
          },
        ],
      },
    },
    include: { fiscalYears: true },
  });

  revalidatePath("/", "layout");
  redirect(`/projects/${project.id}/years/${project.fiscalYears[0].id}`);
}

export async function renameProjectAction(
  _prevState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const userId = await requireUserId();

  const parsed = renameProjectSchema.safeParse({
    projectId: formData.get("projectId"),
    name: formData.get("name"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { projectId, name } = parsed.data;
  const result = await db.project.updateMany({
    where: { id: projectId, userId },
    data: { name },
  });
  if (result.count === 0) {
    return { error: "Project not found." };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteProjectAction(formData: FormData) {
  const userId = await requireUserId();

  const projectId = formData.get("projectId");
  if (typeof projectId !== "string" || !projectId) return;

  await db.project.deleteMany({ where: { id: projectId, userId } });

  revalidatePath("/", "layout");
  redirect("/");
}
