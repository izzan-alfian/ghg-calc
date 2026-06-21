import * as z from "zod";

export const updateGwpSetSchema = z.object({
  fiscalYearId: z.string().min(1),
  scope: z.coerce.number().int().min(1).max(3),
  gwpSetId: z.string().min(1),
});

export const updateScope2MethodSchema = z.object({
  fiscalYearId: z.string().min(1),
  method: z.enum(["location", "market"]),
});
