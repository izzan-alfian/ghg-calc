import { describe, expect, it } from "vitest";
import { calcScope3Row } from "@/lib/calc/scope3";

describe("calcScope3Row", () => {
  it("computes spend-based CO2e (quantity x EF)", () => {
    // Seeded cat1_purchased_goods_spend, Section 8.5: 0.45 kg CO2e/USD.
    expect(calcScope3Row(1000, 0.45)).toBe(450);
  });

  it("scales linearly with quantity", () => {
    expect(calcScope3Row(2000, 0.45)).toBe(900);
  });
});
