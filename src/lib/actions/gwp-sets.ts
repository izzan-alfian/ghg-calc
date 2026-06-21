"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { saveGwpSetSchema } from "@/lib/validation/gwp-set";

export type GwpSetActionState = { error?: string; success?: boolean } | undefined;

export async function saveGwpSetAction(
  _prevState: GwpSetActionState,
  formData: FormData,
): Promise<GwpSetActionState> {
  const userId = await requireUserId();

  const parsed = saveGwpSetSchema.safeParse({
    setId: formData.get("setId") || undefined,
    name: formData.get("name"),
    baseSetId: formData.get("baseSetId") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { setId, name } = parsed.data;

  const gases = await db.gas.findMany();
  const values: { gasCode: string; gwpValue: number }[] = [];
  for (const gas of gases) {
    const raw = formData.get(`gwp_${gas.code}`);
    const num = Number(raw);
    if (raw === null || Number.isNaN(num) || num < 0) {
      return { error: `Enter a valid GWP value for ${gas.code}.` };
    }
    values.push({ gasCode: gas.code, gwpValue: num });
  }

  if (setId) {
    const existing = await db.gwpSet.findFirst({ where: { id: setId, userId, isSystem: false } });
    if (!existing) {
      return { error: "GWP set not found." };
    }

    await db.gwpSet.update({ where: { id: setId }, data: { name } });
    await db.$transaction(
      values.map((v) =>
        db.gwpValue.upsert({
          where: { gwpSetId_gasCode: { gwpSetId: setId, gasCode: v.gasCode } },
          update: { gwpValue: v.gwpValue },
          create: { gwpSetId: setId, gasCode: v.gasCode, gwpValue: v.gwpValue },
        }),
      ),
    );
  } else {
    const created = await db.gwpSet.create({
      data: { userId, name, source: "custom", isSystem: false },
    });
    await db.gwpValue.createMany({
      data: values.map((v) => ({ gwpSetId: created.id, gasCode: v.gasCode, gwpValue: v.gwpValue })),
    });
  }

  revalidatePath("/settings");
  return { success: true };
}

export async function deleteGwpSetAction(setId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();

  const set = await db.gwpSet.findFirst({ where: { id: setId, userId, isSystem: false } });
  if (!set) return { error: "GWP set not found." };

  const usageCount = await db.fiscalYearScopeSetting.count({ where: { gwpSetId: setId } });
  if (usageCount > 0) {
    return {
      error: `This GWP set is used by ${usageCount} fiscal year scope${usageCount === 1 ? "" : "s"}. Switch ${usageCount === 1 ? "it" : "them"} to a different GWP set before deleting.`,
    };
  }

  await db.gwpSet.delete({ where: { id: setId } });
  revalidatePath("/settings");
  return {};
}
