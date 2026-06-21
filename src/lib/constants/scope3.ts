/** The 15 GHG Protocol Scope 3 categories, exact names per PROJECT-PLAN.md Section 5.4. */
export const SCOPE3_CATEGORY_LABELS: Record<number, string> = {
  1: "Purchased goods and services",
  2: "Capital goods",
  3: "Fuel- and energy-related activities",
  4: "Upstream transportation and distribution",
  5: "Waste generated in operations",
  6: "Business travel",
  7: "Employee commuting",
  8: "Upstream leased assets",
  9: "Downstream transportation and distribution",
  10: "Processing of sold products",
  11: "Use of sold products",
  12: "End-of-life treatment of sold products",
  13: "Downstream leased assets",
  14: "Franchises",
  15: "Investments",
};

export const SCOPE3_METHOD_LABELS: Record<string, string> = {
  spend: "Spend-based",
  activity: "Activity-based",
  distance: "Distance-based",
  average: "Average-data",
  supplier: "Supplier-specific",
};
