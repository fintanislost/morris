import { z } from "zod";
import { PROJECT_ITEM_ROLES } from "@/lib/db/schema";

export const createTemplateSchema = z.object({
  name: z.string().min(1, "Name is required").max(300),
  description: z.string().max(1000).optional(),
});

export const updateTemplateSchema = createTemplateSchema.partial();

export const addTemplateItemSchema = z.object({
  itemId: z.string().min(1),
  role: z.enum(PROJECT_ITEM_ROLES),
  quantityRequired: z.number().min(0).optional(),
  quantityUnit: z.string().max(50).optional(),
  note: z.string().max(500).optional(),
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type AddTemplateItemInput = z.infer<typeof addTemplateItemSchema>;
