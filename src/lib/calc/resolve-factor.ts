/**
 * PROJECT-PLAN.md Section 6. Per-fiscal-year override wins over the system default.
 *
 * The plan's pseudocode has a third, middle layer ("user global custom default"), but Section 16
 * explicitly puts that out of scope for the MVP (no `*UserDefault` table exists yet) — so this
 * resolves exactly the two layers that exist. Adding the middle layer later only means adding
 * one more parameter and one more `??` here; every call site stays the same shape.
 *
 * Deliberately has no DB import, unlike resolvers.ts, so it stays a pure, dependency-free unit
 * to test (Section 9.6).
 */
export function resolveFactor<T>(
  fiscalYearOverride: T | null | undefined,
  systemDefault: T | null | undefined,
): T | null {
  return fiscalYearOverride ?? systemDefault ?? null;
}
