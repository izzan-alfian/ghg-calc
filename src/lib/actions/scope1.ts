"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { calcScope1Row } from "@/lib/calc/scope1";
import { getGwpMap } from "@/lib/calc/gwp";
import { resolveFuelFactor } from "@/lib/calc/resolvers";
import { recomputeScope1Records } from "@/lib/calc/recompute";
import {
  createScope1RowSchema,
  setFuelFactorOverrideSchema,
  updateScope1RowSchema,
} from "@/lib/validation/scope1";

export type Scope1RowDTO = {
  id: string;
  subcategory: string;
  itemKey: string;
  itemName: string;
  quantity: number;
  unit: string;
  notes: string | null;
  co2eKg: number;
  isRefrigerant: boolean;
};

async function assertOwnsFiscalYear(fiscalYearId: string, userId: string) {
  return db.fiscalYear.findFirst({
    where: { id: fiscalYearId, project: { userId } },
    include: { project: true },
  });
}

export async function createScope1RowAction(
  fiscalYearId: string,
  fuelKey: string,
): Promise<{ row: Scope1RowDTO } | { error: string }> {
  const userId = await requireUserId();

  const parsed = createScope1RowSchema.safeParse({ fiscalYearId, fuelKey });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return { error: "Fiscal year not found." };

  const fuel = await db.fuel.findUnique({ where: { key: fuelKey } });
  if (!fuel) return { error: "Unknown fuel." };

  const record = await db.scope1Record.create({
    data: {
      fiscalYearId,
      subcategory: fuel.subcategory,
      itemKey: fuel.key,
      quantity: 0,
      unit: fuel.defaultUnit,
      co2eKg: 0,
    },
  });

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);

  return {
    row: {
      id: record.id,
      subcategory: record.subcategory,
      itemKey: record.itemKey,
      itemName: fuel.name,
      quantity: Number(record.quantity),
      unit: record.unit,
      notes: record.notes,
      co2eKg: Number(record.co2eKg),
      isRefrigerant: fuel.isRefrigerant,
    },
  };
}

export async function updateScope1RowAction(
  rowId: string,
  quantity: number,
  notes: string,
): Promise<{ co2eKg: number } | { error: string }> {
  const userId = await requireUserId();

  const parsed = updateScope1RowSchema.safeParse({ rowId, quantity, notes });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const record = await db.scope1Record.findFirst({
    where: { id: rowId, fiscalYear: { project: { userId } } },
    include: { fiscalYear: { include: { project: true, scopeSettings: true } } },
  });
  if (!record) return { error: "Row not found." };

  const setting = record.fiscalYear.scopeSettings.find((s) => s.scope === 1);
  if (!setting) return { error: "Scope 1 settings missing for this fiscal year." };

  const [factor, gwpMap] = await Promise.all([
    resolveFuelFactor(record.fiscalYearId, record.itemKey),
    getGwpMap(setting.gwpSetId),
  ]);
  const co2eKg = factor ? calcScope1Row(parsed.data.quantity, factor, gwpMap) : 0;

  await db.scope1Record.update({
    where: { id: rowId },
    data: { quantity: parsed.data.quantity, notes: parsed.data.notes || null, co2eKg },
  });

  revalidatePath(`/projects/${record.fiscalYear.projectId}/years/${record.fiscalYearId}`);

  return { co2eKg };
}

export async function deleteScope1RowAction(rowId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();

  const record = await db.scope1Record.findFirst({
    where: { id: rowId, fiscalYear: { project: { userId } } },
    include: { fiscalYear: true },
  });
  if (!record) return {};

  await db.scope1Record.delete({ where: { id: rowId } });

  revalidatePath(`/projects/${record.fiscalYear.projectId}/years/${record.fiscalYearId}`);
  return {};
}

export type FactorOverrideActionState = { error?: string; success?: boolean } | undefined;

export async function setFuelFactorOverrideAction(
  _prevState: FactorOverrideActionState,
  formData: FormData,
): Promise<FactorOverrideActionState> {
  const userId = await requireUserId();

  const parsed = setFuelFactorOverrideSchema.safeParse({
    fiscalYearId: formData.get("fiscalYearId"),
    fuelKey: formData.get("fuelKey"),
    efCo2: formData.get("efCo2"),
    efCh4: formData.get("efCh4"),
    efN2o: formData.get("efN2o"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { fiscalYearId, fuelKey, efCo2, efCh4, efN2o } = parsed.data;

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return { error: "Fiscal year not found." };

  await db.fuelEmissionFactorOverride.upsert({
    where: { fiscalYearId_fuelKey: { fiscalYearId, fuelKey } },
    update: { efCo2, efCh4, efN2o },
    create: { fiscalYearId, fuelKey, efCo2, efCh4, efN2o },
  });

  await recomputeScope1Records(fiscalYearId);

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);
  return { success: true };
}

export async function resetFuelFactorOverrideAction(formData: FormData): Promise<void> {
  const userId = await requireUserId();

  const fiscalYearId = formData.get("fiscalYearId");
  const fuelKey = formData.get("fuelKey");
  if (typeof fiscalYearId !== "string" || typeof fuelKey !== "string") return;

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return;

  await db.fuelEmissionFactorOverride.deleteMany({ where: { fiscalYearId, fuelKey } });
  await recomputeScope1Records(fiscalYearId);

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);
}
