import * as z from "zod";

const yearSchema = z.coerce
  .number()
  .int({ error: "Year must be a whole number." })
  .min(1900, { error: "Year must be 1900 or later." })
  .max(2999, { error: "Year must be 2999 or earlier." });

export const createFiscalYearSchema = z.object({
  projectId: z.string().min(1),
  year: yearSchema,
});

export const renameFiscalYearSchema = z.object({
  fiscalYearId: z.string().min(1),
  year: yearSchema,
});
