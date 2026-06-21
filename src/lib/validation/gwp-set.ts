import * as z from "zod";

export const saveGwpSetSchema = z.object({
  setId: z.string().optional(),
  name: z.string().trim().min(1, { error: "Name is required." }).max(120),
  baseSetId: z.string().optional(),
});
