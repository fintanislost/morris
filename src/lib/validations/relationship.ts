import { z } from "zod";
import { RELATIONSHIP_TYPES } from "@/lib/db/schema";

export const createRelationshipSchema = z.object({
  targetItemId: z.string().min(1, "Target item is required"),
  relationshipType: z.enum(RELATIONSHIP_TYPES),
});

export type CreateRelationshipInput = z.infer<typeof createRelationshipSchema>;
