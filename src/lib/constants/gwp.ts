/** Well-known IDs for the system GWP sets seeded in prisma/seed.ts (PROJECT-PLAN.md Section 8.2). */
export const SYSTEM_GWP_SET_IDS = {
  AR4: "gwp-ar4",
  AR5: "gwp-ar5",
  AR6: "gwp-ar6",
} as const;

/** Default GWP set for new fiscal years (PROJECT-PLAN.md Section 4.2 / 5.5). */
export const DEFAULT_GWP_SET_ID: string = SYSTEM_GWP_SET_IDS.AR6;

/** Display order for gas codes (Section 8.1/8.2) — DB has no inherent order. */
export const GAS_DISPLAY_ORDER = [
  "CO2",
  "CH4",
  "CH4_fossil",
  "N2O",
  "SF6",
  "NF3",
  "HFC-23",
  "HFC-32",
  "HFC-125",
  "HFC-134a",
] as const;
