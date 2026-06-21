import * as z from "zod";

export const createScope1RowSchema = z.object({
  fiscalYearId: z.string().min(1),
  fuelKey: z.string().min(1),
});

export const updateScope1RowSchema = z.object({
  rowId: z.string().min(1),
  quantity: z.coerce.number().min(0, { error: "Quantity must be 0 or greater." }),
  notes: z.string().trim().max(500).optional(),
});

export const setFuelFactorOverrideSchema = z.object({
  fiscalYearId: z.string().min(1),
  fuelKey: z.string().min(1),
  efCo2: z.coerce.number().min(0, { error: "Must be 0 or greater." }),
  efCh4: z.coerce.number().min(0, { error: "Must be 0 or greater." }),
  efN2o: z.coerce.number().min(0, { error: "Must be 0 or greater." }),
});
