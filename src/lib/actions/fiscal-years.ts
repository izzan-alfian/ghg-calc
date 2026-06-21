"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { DEFAULT_GWP_SET_ID } from "@/lib/constants/gwp";
import { createFiscalYearSchema, renameFiscalYearSchema } from "@/lib/validation/fiscal-year";
import { Prisma } from "@/generated/prisma/client";

export type FiscalYearActionState = { error?: string; success?: boolean } | undefined;

function yearBounds(year: number) {
  return {
    startDate: new Date(Date.UTC(year, 0, 1)),
    endDate: new Date(Date.UTC(year, 11, 31)),
  };
}

function isDuplicateYear(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createFiscalYearAction(
  _prevState: FiscalYearActionState,
  formData: FormData,
): Promise<FiscalYearActionState> {
  const userId = await requireUserId();

  const parsed = createFiscalYearSchema.safeParse({
    projectId: formData.get("projectId"),
    year: formData.get("year"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { projectId, year } = parsed.data;

  const project = await db.project.findFirst({ where: { id: projectId, userId } });
  if (!project) {
    return { error: "Project not found." };
  }

  const { startDate, endDate } = yearBounds(year);

  let fiscalYear;
  try {
    fiscalYear = await db.fiscalYear.create({
      data: {
        projectId,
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
    });
  } catch (error) {
    if (isDuplicateYear(error)) {
      return { error: `Fiscal year ${year} already exists for this project.` };
    }
    throw error;
  }

  revalidatePath("/", "layout");
  redirect(`/projects/${projectId}/years/${fiscalYear.id}`);
}

export async function renameFiscalYearAction(
  _prevState: FiscalYearActionState,
  formData: FormData,
): Promise<FiscalYearActionState> {
  const userId = await requireUserId();

  const parsed = renameFiscalYearSchema.safeParse({
    fiscalYearId: formData.get("fiscalYearId"),
    year: formData.get("year"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { fiscalYearId, year } = parsed.data;

  const fiscalYear = await db.fiscalYear.findFirst({
    where: { id: fiscalYearId, project: { userId } },
  });
  if (!fiscalYear) {
    return { error: "Fiscal year not found." };
  }

  const { startDate, endDate } = yearBounds(year);

  try {
    await db.fiscalYear.update({
      where: { id: fiscalYearId },
      data: { year, startDate, endDate },
    });
  } catch (error) {
    if (isDuplicateYear(error)) {
      return { error: `Fiscal year ${year} already exists for this project.` };
    }
    throw error;
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteFiscalYearAction(formData: FormData) {
  const userId = await requireUserId();

  const fiscalYearId = formData.get("fiscalYearId");
  if (typeof fiscalYearId !== "string" || !fiscalYearId) return;

  const fiscalYear = await db.fiscalYear.findFirst({
    where: { id: fiscalYearId, project: { userId } },
  });
  if (!fiscalYear) return;

  await db.fiscalYear.delete({ where: { id: fiscalYearId } });

  revalidatePath("/", "layout");
  redirect(`/projects/${fiscalYear.projectId}`);
}
