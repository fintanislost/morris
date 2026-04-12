import { describe, it, expect } from "vitest";
import {
  trigramSimilarity,
  levenshteinDistance,
  levenshteinSimilarity,
  fuzzyScore,
} from "@/lib/fuzzy-match";

describe("trigramSimilarity", () => {
  it("returns 1 for identical strings", () => {
    expect(trigramSimilarity("hello", "hello")).toBe(1);
  });

  it("returns 0 for completely different strings", () => {
    expect(trigramSimilarity("abc", "xyz")).toBe(0);
  });

  it("is case insensitive", () => {
    expect(trigramSimilarity("Birthday Blooms", "birthday blooms")).toBe(1);
  });

  it("returns high similarity for similar names", () => {
    expect(trigramSimilarity("Birthday Blooms", "Birthday Bloom Set")).toBeGreaterThan(0.5);
  });

  it("returns low similarity for different names", () => {
    expect(trigramSimilarity("Birthday Blooms", "Memento Tuxedo Black")).toBeLessThan(0.2);
  });

  it("handles empty strings", () => {
    expect(trigramSimilarity("", "hello")).toBe(0);
    expect(trigramSimilarity("hello", "")).toBe(0);
  });
});

describe("levenshteinDistance", () => {
  it("returns 0 for identical strings", () => {
    expect(levenshteinDistance("hello", "hello")).toBe(0);
  });

  it("returns string length for empty comparison", () => {
    expect(levenshteinDistance("hello", "")).toBe(5);
    expect(levenshteinDistance("", "hello")).toBe(5);
  });

  it("returns 1 for single character difference", () => {
    expect(levenshteinDistance("hello", "hallo")).toBe(1);
  });

  it("is case insensitive", () => {
    expect(levenshteinDistance("Hello", "hello")).toBe(0);
  });
});

describe("levenshteinSimilarity", () => {
  it("returns 1 for identical strings", () => {
    expect(levenshteinSimilarity("hello", "hello")).toBe(1);
  });

  it("returns 0 for completely different same-length strings", () => {
    expect(levenshteinSimilarity("abc", "xyz")).toBeLessThan(0.1);
  });
});

describe("fuzzyScore", () => {
  it("returns 1 for identical strings", () => {
    expect(fuzzyScore("Birthday Blooms", "Birthday Blooms")).toBe(1);
  });

  it("returns high score for near-duplicates", () => {
    expect(fuzzyScore("Birthday Blooms", "Birthday Bloom")).toBeGreaterThan(0.7);
    expect(fuzzyScore("Birthday Blooms", "Birthday Blooms Set")).toBeGreaterThan(0.6);
  });

  it("returns low score for different products", () => {
    expect(fuzzyScore("Birthday Blooms", "Memento Tuxedo Black")).toBeLessThan(0.3);
  });

  it("handles brand+name matching", () => {
    // Same product, slight name variation
    expect(
      fuzzyScore("Lovely Lattice Stamp Set", "Lovely Lattice"),
    ).toBeGreaterThan(0.5);
  });
});
