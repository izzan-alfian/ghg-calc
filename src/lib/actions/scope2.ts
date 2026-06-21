"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { calcScope2Row } from "@/lib/calc/scope2";
import { resolveGridFactor } from "@/lib/calc/resolvers";
import { recomputeScope2Records } from "@/lib/calc/recompute";
import {
  createScope2RowSchema,
  setGridFactorOverrideSchema,
  updateScope2RowSchema,
} from "@/lib/validation/scope2";

export type Scope2RowDTO = {
  id: string;
  energyType: string;
  method: "location" | "market";
  regionKey: string | null;
  supplierFactorCo2e: number | null;
  quantity: number;
  unit: string;
  notes: string | null;
  co2eKg: number;
};

async function assertOwnsFiscalYear(fiscalYearId: string, userId: string) {
  return db.fiscalYear.findFirst({
    where: { id: fiscalYearId, project: { userId } },
    include: { project: true, scopeSettings: true },
  });
}

export async function createScope2RowAction(
  fiscalYearId: string,
  energyType: string,
): Promise<{ row: Scope2RowDTO } | { error: string }> {
  const userId = await requireUserId();

  const parsed = createScope2RowSchema.safeParse({ fiscalYearId, energyType });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return { error: "Fiscal year not found." };

  const scope2Setting = fiscalYear.scopeSettings.find((s) => s.scope === 2);
  const defaultMethod = (scope2Setting?.scope2Method as "location" | "market") ?? "location";

  const record = await db.scope2Record.create({
    data: {
      fiscalYearId,
      energyType: parsed.data.energyType,
      method: defaultMethod,
      quantity: 0,
      unit: "kWh",
      co2eKg: 0,
    },
  });

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);

  return {
    row: {
      id: record.id,
      energyType: record.energyType,
      method: record.method as "location" | "market",
      regionKey: record.regionKey,
      supplierFactorCo2e: record.supplierFactorCo2e ? Number(record.supplierFactorCo2e) : null,
      quantity: Number(record.quantity),
      unit: record.unit,
      notes: record.notes,
      co2eKg: Number(record.co2eKg),
    },
  };
}

export async function updateScope2RowAction(
  rowId: string,
  patch: {
    method: string;
    regionKey?: string;
    supplierFactorCo2e?: number;
    quantity: number;
    notes: string;
  },
): Promise<{ co2eKg: number } | { error: string }> {
  const userId = await requireUserId();

  const parsed = updateScope2RowSchema.safeParse({ rowId, ...patch });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const record = await db.scope2Record.findFirst({
    where: { id: rowId, fiscalYear: { project: { userId } } },
    include: { fiscalYear: { include: { project: true } } },
  });
  if (!record) return { error: "Row not found." };

  const { method, regionKey, supplierFactorCo2e, quantity, notes } = parsed.data;

  let gridFactorCo2e = 0;
  if (method === "location" && regionKey) {
    gridFactorCo2e = (await resolveGridFactor(record.fiscalYearId, regionKey)) ?? 0;
  }
  const co2eKg = calcScope2Row(quantity, method, gridFactorCo2e, supplierFactorCo2e ?? null);

  await db.scope2Record.update({
    where: { id: rowId },
    data: {
      method,
      regionKey: method === "location" ? regionKey ?? null : null,
      supplierFactorCo2e: method === "market" ? supplierFactorCo2e ?? null : null,
      quantity,
      notes: notes || null,
      co2eKg,
    },
  });

  revalidatePath(`/projects/${record.fiscalYear.projectId}/years/${record.fiscalYearId}`);

  return { co2eKg };
}

export async function deleteScope2RowAction(rowId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();

  const record = await db.scope2Record.findFirst({
    where: { id: rowId, fiscalYear: { project: { userId } } },
    include: { fiscalYear: true },
  });
  if (!record) return {};

  await db.scope2Record.delete({ where: { id: rowId } });

  revalidatePath(`/projects/${record.fiscalYear.projectId}/years/${record.fiscalYearId}`);
  return {};
}

export type GridFactorOverrideActionState = { error?: string; success?: boolean } | undefined;

export async function setGridFactorOverrideAction(
  _prevState: GridFactorOverrideActionState,
  formData: FormData,
): Promise<GridFactorOverrideActionState> {
  const userId = await requireUserId();

  const parsed = setGridFactorOverrideSchema.safeParse({
    fiscalYearId: formData.get("fiscalYearId"),
    regionKey: formData.get("regionKey"),
    efCo2e: formData.get("efCo2e"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { fiscalYearId, regionKey, efCo2e } = parsed.data;

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return { error: "Fiscal year not found." };

  await db.gridFactorOverride.upsert({
    where: { fiscalYearId_regionKey: { fiscalYearId, regionKey } },
    update: { efCo2e },
    create: { fiscalYearId, regionKey, efCo2e },
  });

  await recomputeScope2Records(fiscalYearId);

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);
  return { success: true };
}

export async function resetGridFactorOverrideAction(formData: FormData): Promise<void> {
  const userId = await requireUserId();

  const fiscalYearId = formData.get("fiscalYearId");
  const regionKey = formData.get("regionKey");
  if (typeof fiscalYearId !== "string" || typeof regionKey !== "string") return;

  const fiscalYear = await assertOwnsFiscalYear(fiscalYearId, userId);
  if (!fiscalYear) return;

  await db.gridFactorOverride.deleteMany({ where: { fiscalYearId, regionKey } });
  await recomputeScope2Records(fiscalYearId);

  revalidatePath(`/projects/${fiscalYear.projectId}/years/${fiscalYearId}`);
}
