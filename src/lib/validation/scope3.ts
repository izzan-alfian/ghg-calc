import * as z from "zod";

export const createScope3RowSchema = z.object({
  fiscalYearId: z.string().min(1),
  itemKey: z.string().min(1),
});

export const updateScope3RowSchema = z.object({
  rowId: z.string().min(1),
  quantity: z.coerce.number().min(0, { error: "Quantity must be 0 or greater." }),
  notes: z.string().trim().max(500).optional(),
});

export const setScope3FactorOverrideSchema = z.object({
  fiscalYearId: z.string().min(1),
  itemKey: z.string().min(1),
  efCo2e: z.coerce.number().min(0, { error: "Must be 0 or greater." }),
});
