"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { calcScope3Row } from "@/lib/calc/scope3";
import { resolveScope3Factor } from "@/lib/calc/resolvers";
import { recomputeScope3Records } from "@/lib/calc/recompute";
import {
  createScope3RowSchema,
  setScope3FactorOverrideSchema,
  updateScope3RowSchema,
} from "@/lib/validation/scope3";

export type Scope3RowDTO = {
  id: string;
  category: number;
  method: string;
  itemKey: string;
  itemName: string;
  quantity: number;
  unit: string;
  notes: string | null;
  co2eKg: number;
};

async function assertOwnsFiscalYear(fiscalYearId: string, userId: string) {
  return db.fiscalYear.findFirst({
    where: { id: fiscalYearId, project: { userId } },
    include: { project: true },
  });
}

export async function createScope3RowAction(
  fiscalYearId: string,
  itemKey: string,
): Promise<{ row: Scope3RowDTO } | { error: string }> {
  const userId = await requireUserId();

  const parsed = createScope3RowSchema.safeParse({ fiscalYearId, itemKey });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return { error: "Fiscal year not found." };

  const factorDefault = await db.scope3FactorDefault.findUnique({ where: { key: itemKey } });
  if (!factorDefault) return { error: "Unknown factor." };

  const record = await db.scope3Record.create({
    data: {
      fiscalYearId,
      category: factorDefault.category,
      method: factorDefault.method,
      itemKey: factorDefault.key,
      quantity: 0,
      unit: factorDefault.unit,
      co2eKg: 0,
    },
  });

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);

  return {
    row: {
      id: record.id,
      category: record.category,
      method: record.method,
      itemKey: record.itemKey,
      itemName: factorDefault.name,
      quantity: Number(record.quantity),
      unit: record.unit,
      notes: record.notes,
      co2eKg: Number(record.co2eKg),
    },
  };
}

export async function updateScope3RowAction(
  rowId: string,
  quantity: number,
  notes: string,
): Promise<{ co2eKg: number } | { error: string }> {
  const userId = await requireUserId();

  const parsed = updateScope3RowSchema.safeParse({ rowId, quantity, notes });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const record = await db.scope3Record.findFirst({
    where: { id: rowId, fiscalYear: { project: { userId } } },
    include: { fiscalYear: { include: { project: true } } },
  });
  if (!record) return { error: "Row not found." };

  const efCo2e = (await resolveScope3Factor(record.fiscalYearId, record.itemKey)) ?? 0;
  const co2eKg = calcScope3Row(parsed.data.quantity, efCo2e);

  await db.scope3Record.update({
    where: { id: rowId },
    data: { quantity: parsed.data.quantity, notes: parsed.data.notes || null, co2eKg },
  });

  revalidatePath(`/projects/${record.fiscalYear.projectId}/years/${record.fiscalYearId}`);

  return { co2eKg };
}

export async function deleteScope3RowAction(rowId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();

  const record = await db.scope3Record.findFirst({
    where: { id: rowId, fiscalYear: { project: { userId } } },
    include: { fiscalYear: true },
  });
  if (!record) return {};

  await db.scope3Record.delete({ where: { id: rowId } });

  revalidatePath(`/projects/${record.fiscalYear.projectId}/years/${record.fiscalYearId}`);
  return {};
}

export type Scope3FactorOverrideActionState = { error?: string; success?: boolean } | undefined;

export async function setScope3FactorOverrideAction(
  _prevState: Scope3FactorOverrideActionState,
  formData: FormData,
): Promise<Scope3FactorOverrideActionState> {
  const userId = await requireUserId();

  const parsed = setScope3FactorOverrideSchema.safeParse({
    fiscalYearId: formData.get("fiscalYearId"),
    itemKey: formData.get("itemKey"),
    efCo2e: formData.get("efCo2e"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { fiscalYearId, itemKey, efCo2e } = parsed.data;

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return { error: "Fiscal year not found." };

  await db.scope3FactorOverride.upsert({
    where: { fiscalYearId_itemKey: { fiscalYearId, itemKey } },
    update: { efCo2e },
    create: { fiscalYearId, itemKey, efCo2e },
  });

  await recomputeScope3Records(fiscalYearId);

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);
  return { success: true };
}

export async function resetScope3FactorOverrideAction(formData: FormData): Promise<void> {
  const userId = await requireUserId();

  const fiscalYearId = formData.get("fiscalYearId");
  const itemKey = formData.get("itemKey");
  if (typeof fiscalYearId !== "string" || typeof itemKey !== "string") return;

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return;

  await db.scope3FactorOverride.deleteMany({ where: { fiscalYearId, itemKey } });
  await recomputeScope3Records(fiscalYearId);

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);
}
