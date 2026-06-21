"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { recomputeScope1Records } from "@/lib/calc/recompute";
import { updateGwpSetSchema, updateScope2MethodSchema } from "@/lib/validation/scope-settings";

export async function updateGwpSetAction(
  fiscalYearId: string,
  scope: number,
  gwpSetId: string,
): Promise<{ error?: string }> {
  const userId = await requireUserId();

  const parsed = updateGwpSetSchema.safeParse({ fiscalYearId, scope, gwpSetId });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const fiscalYear = await db.fiscalYear.findFirst({
    where: { id: parsed.data.fiscalYearId, project: { userId } },
    include: { project: true },
  });
  if (!fiscalYear) {
    return { error: "Fiscal year not found." };
  }

  const gwpSet = await db.gwpSet.findFirst({
    where: { id: parsed.data.gwpSetId, OR: [{ isSystem: true }, { userId }] },
  });
  if (!gwpSet) {
    return { error: "GWP set not found." };
  }

  await db.fiscalYearScopeSetting.update({
    where: { fiscalYearId_scope: { fiscalYearId: parsed.data.fiscalYearId, scope: parsed.data.scope } },
    data: { gwpSetId: parsed.data.gwpSetId },
  });

  if (parsed.data.scope === 1) {
    await recomputeScope1Records(parsed.data.fiscalYearId);
  }
  // Scope 2/3 GWP sets are informational only — calcScope2Row/calcScope3Row don't even take a
  // GwpMap argument (Section 5.5: their factors are already expressed in CO2e), so there is
  // nothing to recompute for them, now or later.

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${parsed.data.fiscalYearId}`);
  return {};
}

/**
 * Sets the fiscal year's default Scope 2 method (Section 10.4). Only applies to *new* rows
 * created via the ghost row from now on — existing rows keep whichever method they were
 * created with and can still be changed individually per row (Section 5.3: "overridable per
 * row if you want granularity"). Nothing to recompute here for the same reason as above.
 */
export async function updateScope2MethodAction(
  fiscalYearId: string,
  method: string,
): Promise<{ error?: string }> {
  const userId = await requireUserId();

  const parsed = updateScope2MethodSchema.safeParse({ fiscalYearId, method });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const fiscalYear = await db.fiscalYear.findFirst({
    where: { id: parsed.data.fiscalYearId, project: { userId } },
  });
  if (!fiscalYear) {
    return { error: "Fiscal year not found." };
  }

  await db.fiscalYearScopeSetting.update({
    where: { fiscalYearId_scope: { fiscalYearId: parsed.data.fiscalYearId, scope: 2 } },
    data: { scope2Method: parsed.data.method },
  });

  return {};
}
