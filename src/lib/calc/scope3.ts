/**
 * PROJECT-PLAN.md Section 9.4. Pure — no DB calls. Scope 3 factors are almost always published
 * already in CO2e, so the GWP set is informational only here (Section 5.5).
 */
export function calcScope3Row(quantity: number, efCo2e: number): number {
  return quantity * efCo2e;
}
