import { db } from "@/lib/db";
import { calcScope1Row } from "@/lib/calc/scope1";
import { calcScope2Row } from "@/lib/calc/scope2";
import { calcScope3Row } from "@/lib/calc/scope3";
import { getGwpMap } from "@/lib/calc/gwp";
import { resolveFuelFactor, resolveGridFactor, resolveScope3Factor } from "@/lib/calc/resolvers";
import type { Scope2Method } from "@/lib/calc/types";

/**
 * PROJECT-PLAN.md Section 9.5: "When a fiscal year's GWP set or a factor override changes,
 * recompute all affected rows in that year/scope in a transaction."
 */
export async function recomputeScope1Records(fiscalYearId: string): Promise<void> {
  const setting = await db.fiscalYearScopeSetting.findUnique({
    where: { fiscalYearId_scope: { fiscalYearId, scope: 1 } },
  });
  if (!setting) return;

  const [gwpMap, records] = await Promise.all([
    getGwpMap(setting.gwpSetId),
    db.scope1Record.findMany({ where: { fiscalYearId } }),
  ]);
  if (records.length === 0) return;

  const computed = await Promise.all(
    records.map(async (record) => {
      const factor = await resolveFuelFactor(fiscalYearId, record.itemKey);
      const co2eKg = factor ? calcScope1Row(Number(record.quantity), factor, gwpMap) : 0;
      return { id: record.id, co2eKg };
    }),
  );

  await db.$transaction(
    computed.map(({ id, co2eKg }) => db.scope1Record.update({ where: { id }, data: { co2eKg } })),
  );
}

/** Same recompute-in-a-transaction pattern as recomputeScope1Records, for grid factor overrides. */
export async function recomputeScope2Records(fiscalYearId: string): Promise<void> {
  const records = await db.scope2Record.findMany({ where: { fiscalYearId } });
  if (records.length === 0) return;

  const computed = await Promise.all(
    records.map(async (record) => {
      let gridFactorCo2e = 0;
      if (record.method === "location" && record.regionKey) {
        gridFactorCo2e = (await resolveGridFactor(fiscalYearId, record.regionKey)) ?? 0;
      }
      const co2eKg = calcScope2Row(
        Number(record.quantity),
        record.method as Scope2Method,
        gridFactorCo2e,
        record.supplierFactorCo2e ? Number(record.supplierFactorCo2e) : null,
      );
      return { id: record.id, co2eKg };
    }),
  );

  await db.$transaction(
    computed.map(({ id, co2eKg }) => db.scope2Record.update({ where: { id }, data: { co2eKg } })),
  );
}

/** Same recompute-in-a-transaction pattern again, for Scope 3 factor overrides. */
export async function recomputeScope3Records(fiscalYearId: string): Promise<void> {
  const records = await db.scope3Record.findMany({ where: { fiscalYearId } });
  if (records.length === 0) return;

  const computed = await Promise.all(
    records.map(async (record) => {
      const efCo2e = (await resolveScope3Factor(fiscalYearId, record.itemKey)) ?? 0;
      const co2eKg = calcScope3Row(Number(record.quantity), efCo2e);
      return { id: record.id, co2eKg };
    }),
  );

  await db.$transaction(
    computed.map(({ id, co2eKg }) => db.scope3Record.update({ where: { id }, data: { co2eKg } })),
  );
}
