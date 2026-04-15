import { z } from "zod";

const colorEntry = z.object({
  family: z.string().max(100),
  name: z.string().max(100).optional(),
  hex: z.string().max(7).optional(),
});

export const createPaletteSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  description: z.string().max(500).optional(),
  colors: z.array(colorEntry).min(1, "At least one color required"),
});

export const updatePaletteSchema = createPaletteSchema.partial();

export type CreatePaletteInput = z.infer<typeof createPaletteSchema>;
export type UpdatePaletteInput = z.infer<typeof updatePaletteSchema>;
export type ColorEntry = z.infer<typeof colorEntry>;
