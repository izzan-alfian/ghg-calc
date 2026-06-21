import { describe, expect, it } from "vitest";
import { calcScope1Row } from "@/lib/calc/scope1";
import type { FuelFactor, GwpMap } from "@/lib/calc/types";

// Seeded values, PROJECT-PLAN.md Section 8.2 / 8.3.
const DIESEL: FuelFactor = { efCo2: 2.68, efCh4: 0.0001, efN2o: 0.00002, isRefrigerant: false };
const AR5: GwpMap = { CO2: 1, CH4: 28, N2O: 265 };
const AR6: GwpMap = { CO2: 1, CH4: 27.0, N2O: 273 };

describe("calcScope1Row", () => {
  it("computes diesel combustion CO2e and differs correctly between AR5 and AR6", () => {
    const co2eAr5 = calcScope1Row(1000, DIESEL, AR5);
    const co2eAr6 = calcScope1Row(1000, DIESEL, AR6);

    expect(co2eAr5).toBeCloseTo(2688.1, 5);
    expect(co2eAr6).toBeCloseTo(2688.16, 5);
    expect(co2eAr5).not.toBeCloseTo(co2eAr6, 5);
  });

  it("computes fugitive HFC-134a as kg leaked x GWP(refrigerant)", () => {
    const hfc134a: FuelFactor = {
      efCo2: 0,
      efCh4: 0,
      efN2o: 0,
      isRefrigerant: true,
      gasCode: "HFC-134a",
    };
    const gwp: GwpMap = { "HFC-134a": 1530 }; // AR6, Section 8.2.

    expect(calcScope1Row(10, hfc134a, gwp)).toBe(15300);
  });

  it("falls back to 0 GWP for an unmapped gas code", () => {
    const unknown: FuelFactor = {
      efCo2: 0,
      efCh4: 0,
      efN2o: 0,
      isRefrigerant: true,
      gasCode: "SOMETHING_NOT_IN_THE_MAP",
    };

    expect(calcScope1Row(10, unknown, {})).toBe(0);
  });
});
