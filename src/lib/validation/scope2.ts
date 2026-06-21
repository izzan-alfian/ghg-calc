import * as z from "zod";

export const ENERGY_TYPES = ["electricity", "steam", "heating", "cooling"] as const;
export const SCOPE2_METHODS = ["location", "market"] as const;

export const createScope2RowSchema = z.object({
  fiscalYearId: z.string().min(1),
  energyType: z.enum(ENERGY_TYPES),
});

export const updateScope2RowSchema = z.object({
  rowId: z.string().min(1),
  method: z.enum(SCOPE2_METHODS),
  regionKey: z.string().min(1).optional(),
  supplierFactorCo2e: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().min(0, { error: "Quantity must be 0 or greater." }),
  notes: z.string().trim().max(500).optional(),
});

export const setGridFactorOverrideSchema = z.object({
  fiscalYearId: z.string().min(1),
  regionKey: z.string().min(1),
  efCo2e: z.coerce.number().min(0, { error: "Must be 0 or greater." }),
});
