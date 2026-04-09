import { describe, it, expect } from "vitest";
import {
  createSentimentSchema,
  normalizeSentiment,
} from "@/lib/validations/sentiment";

describe("createSentimentSchema", () => {
  it("accepts valid input", () => {
    const result = createSentimentSchema.safeParse({
      text: "Happy Birthday!",
    });
    expect(result.success).toBe(true);
  });

  it("accepts input with category", () => {
    const result = createSentimentSchema.safeParse({
      text: "Thinking of you",
      category: "thinking_of_you",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty text", () => {
    const result = createSentimentSchema.safeParse({ text: "" });
    expect(result.success).toBe(false);
  });

  it("rejects missing text", () => {
    const result = createSentimentSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe("normalizeSentiment", () => {
  it("lowercases text", () => {
    expect(normalizeSentiment("Happy Birthday")).toBe("happy birthday");
  });

  it("removes punctuation", () => {
    expect(normalizeSentiment("Happy Birthday!")).toBe("happy birthday");
    expect(normalizeSentiment("Wishing you a wonderful day...")).toBe(
      "wishing you a wonderful day",
    );
  });

  it("normalizes whitespace", () => {
    expect(normalizeSentiment("  thinking   of   you  ")).toBe(
      "thinking of you",
    );
  });

  it("handles mixed case and punctuation", () => {
    expect(normalizeSentiment("You're The BEST!")).toBe("youre the best");
  });

  it("handles empty string", () => {
    expect(normalizeSentiment("")).toBe("");
  });

  it("preserves numbers", () => {
    expect(normalizeSentiment("Happy 50th Birthday!")).toBe(
      "happy 50th birthday",
    );
  });
});
