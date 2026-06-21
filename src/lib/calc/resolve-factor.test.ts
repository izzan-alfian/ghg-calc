import { describe, expect, it } from "vitest";
import { resolveFactor } from "@/lib/calc/resolve-factor";

// The DB-touching wrappers (resolveFuelFactor/resolveGridFactor/resolveScope3Factor) are
// exercised live against the real database in Phases 6-8, the same way Phases 1-4's
// Server Actions were. This tests the pure priority-chain logic from Section 6 directly.
describe("resolveFactor", () => {
  it("prefers the per-fiscal-year override over the system default", () => {
    const override = { efCo2: 5 };
    const systemDefault = { efCo2: 2 };
    expect(resolveFactor(override, systemDefault)).toEqual(override);
  });

  it("falls back to the system default when there is no override", () => {
    const systemDefault = { efCo2: 2 };
    expect(resolveFactor(undefined, systemDefault)).toEqual(systemDefault);
    expect(resolveFactor(null, systemDefault)).toEqual(systemDefault);
  });

  it("returns null when neither an override nor a system default exists", () => {
    expect(resolveFactor(undefined, undefined)).toBeNull();
    expect(resolveFactor(null, null)).toBeNull();
  });
});
