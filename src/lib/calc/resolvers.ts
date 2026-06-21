import { db } from "@/lib/db";
import { resolveFactor } from "@/lib/calc/resolve-factor";
import type { FuelFactor } from "@/lib/calc/types";

export async function resolveFuelFactor(
  fiscalYearId: string,
  fuelKey: string,
): Promise<FuelFactor | null> {
  const [fuel, override, systemDefault] = await Promise.all([
    db.fuel.findUnique({ where: { key: fuelKey } }),
    db.fuelEmissionFactorOverride.findUnique({
      where: { fiscalYearId_fuelKey: { fiscalYearId, fuelKey } },
    }),
    db.fuelEmissionFactorDefault.findUnique({ where: { fuelKey } }),
  ]);

  if (!fuel) return null;

  const ef = resolveFactor(
    override && {
      efCo2: Number(override.efCo2),
      efCh4: Number(override.efCh4),
      efN2o: Number(override.efN2o),
    },
    systemDefault && {
      efCo2: Number(systemDefault.efCo2),
      efCh4: Number(systemDefault.efCh4),
      efN2o: Number(systemDefault.efN2o),
    },
  );
  if (!ef) return null;

  return { ...ef, isRefrigerant: fuel.isRefrigerant, gasCode: fuel.gasCode };
}

export async function resolveGridFactor(
  fiscalYearId: string,
  regionKey: string,
): Promise<number | null> {
  const [override, systemDefault] = await Promise.all([
    db.gridFactorOverride.findUnique({
      where: { fiscalYearId_regionKey: { fiscalYearId, regionKey } },
    }),
    db.gridFactorDefault.findUnique({ where: { key: regionKey } }),
  ]);

  return resolveFactor(
    override && Number(override.efCo2e),
    systemDefault && Number(systemDefault.efCo2e),
  );
}

export async function resolveScope3Factor(
  fiscalYearId: string,
  itemKey: string,
): Promise<number | null> {
  const [override, systemDefault] = await Promise.all([
    db.scope3FactorOverride.findUnique({
      where: { fiscalYearId_itemKey: { fiscalYearId, itemKey } },
    }),
    db.scope3FactorDefault.findUnique({ where: { key: itemKey } }),
  ]);

  return resolveFactor(
    override && Number(override.efCo2e),
    systemDefault && Number(systemDefault.efCo2e),
  );
}
