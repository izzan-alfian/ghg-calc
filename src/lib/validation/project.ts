import * as z from "zod";

export const createProjectSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(1, { error: "Company name is required." })
    .max(120, { error: "Company name is too long." }),
  name: z.string().trim().max(120, { error: "Project name is too long." }).optional(),
});

export const renameProjectSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().trim().min(1, { error: "Name is required." }).max(120, { error: "Name is too long." }),
});
