import type { FuelFactor, GwpMap } from "@/lib/calc/types";

/**
 * PROJECT-PLAN.md Section 9.2. Pure — no DB calls. Pass in the already-resolved factor and
 * GWP map (see resolve-factor.ts / gwp.ts).
 */
export function calcScope1Row(quantity: number, factor: FuelFactor, gwp: GwpMap): number {
  if (factor.isRefrigerant) {
    // The leaked gas itself is the emission: kg leaked x GWP(that refrigerant).
    return quantity * (gwp[factor.gasCode ?? ""] ?? 0);
  }

  const co2 = quantity * factor.efCo2;
  const ch4 = quantity * factor.efCh4;
  const n2o = quantity * factor.efN2o;

  return co2 * (gwp.CO2 ?? 1) + ch4 * (gwp.CH4 ?? 0) + n2o * (gwp.N2O ?? 0);
}
