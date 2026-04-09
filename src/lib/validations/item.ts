import { z } from "zod";
import { ITEM_TYPES, QUANTITY_MODES } from "@/lib/db/schema";

export const createItemSchema = z.object({
  itemType: z.enum(ITEM_TYPES),
  name: z.string().min(1, "Name is required").max(500),
  brand: z.string().max(200).optional(),
  productLine: z.string().max(200).optional(),
  sku: z.string().max(100).optional(),
  barcode: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
  primaryImageUrl: z.string().url().max(2000).optional().or(z.literal("")),
  storageLocationId: z.string().optional(),
  quantityMode: z.enum(QUANTITY_MODES).default("discrete"),
  quantityOwned: z.number().min(0).default(1),
  quantityUnit: z.string().max(50).default("each"),
  colorFamily: z.string().max(100).optional(),
  colorName: z.string().max(100).optional(),
  themeTags: z.array(z.string().max(100)).default([]),
  occasionTags: z.array(z.string().max(100)).default([]),
  cardFormatTags: z.array(z.string().max(100)).default([]),
});

export const updateItemSchema = createItemSchema.partial();

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
