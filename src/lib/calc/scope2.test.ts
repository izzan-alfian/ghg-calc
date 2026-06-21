import { describe, expect, it } from "vitest";
import { calcScope2Row } from "@/lib/calc/scope2";

describe("calcScope2Row", () => {
  it("uses the grid factor for location-based electricity", () => {
    // Seeded JAMALI grid factor, Section 8.4.
    expect(calcScope2Row(1000, "location", 0.85)).toBe(850);
  });

  it("uses the supplier factor (not the grid factor) for market-based electricity", () => {
    expect(calcScope2Row(1000, "market", 0.85, 0.05)).toBe(50);
  });

  it("treats a missing market supplier factor as 0 (e.g. fully renewable contract)", () => {
    expect(calcScope2Row(1000, "market", 0.85, null)).toBe(0);
  });

  it("location and market methods diverge for the same quantity", () => {
    const location = calcScope2Row(1000, "location", 0.85);
    const market = calcScope2Row(1000, "market", 0.85, 0.05);
    expect(location).not.toBe(market);
  });
});
