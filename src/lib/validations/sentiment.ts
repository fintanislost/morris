import { z } from "zod";

export const createSentimentSchema = z.object({
  text: z.string().min(1, "Sentiment text is required").max(500),
  category: z.string().max(100).optional(),
});

export type CreateSentimentInput = z.infer<typeof createSentimentSchema>;

/** Normalize sentiment text for consistent search matching. */
export function normalizeSentiment(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
