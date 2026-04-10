import { z } from "zod";
import { PROJECT_STATUSES, PROJECT_ITEM_ROLES } from "@/lib/db/schema";

export const createProjectSchema = z.object({
  title: z.string().min(1, "Title is required").max(300),
  status: z.enum(PROJECT_STATUSES).default("idea"),
  occasion: z.string().max(200).optional(),
  cardFormat: z.string().max(200).optional(),
  dueDate: z.string().max(20).optional(),
  notes: z.string().max(2000).optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createProjectItemSchema = z.object({
  itemId: z.string().min(1, "Item is required"),
  role: z.enum(PROJECT_ITEM_ROLES),
  quantityRequired: z.number().min(0).optional(),
  quantityUnit: z.string().max(50).optional(),
  quantityReserved: z.number().min(0).default(0),
  note: z.string().max(500).optional(),
});

export const updateProjectItemSchema = z.object({
  role: z.enum(PROJECT_ITEM_ROLES).optional(),
  quantityRequired: z.number().min(0).optional(),
  quantityUnit: z.string().max(50).optional(),
  quantityReserved: z.number().min(0).optional(),
  note: z.string().max(500).optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateProjectItemInput = z.infer<typeof createProjectItemSchema>;
export type UpdateProjectItemInput = z.infer<typeof updateProjectItemSchema>;
