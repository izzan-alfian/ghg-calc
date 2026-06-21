import type { Scope2Method } from "@/lib/calc/types";

/**
 * PROJECT-PLAN.md Section 9.3. Pure — no DB calls. The grid/supplier factor is already
 * expressed in CO2e, so the GWP set has no mathematical effect here (Section 5.5).
 */
export function calcScope2Row(
  quantity: number,
  method: Scope2Method,
  gridFactorCo2e: number,
  supplierFactorCo2e?: number | null,
): number {
  const ef = method === "market" ? (supplierFactorCo2e ?? 0) : gridFactorCo2e;
  return quantity * ef;
}
