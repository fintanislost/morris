import { describe, it, expect } from "vitest";
import { rankSuggestions } from "@/server/suggest";

const brands = [
  { value: "Stampin' Up!", count: 12 },
  { value: "Spellbinders", count: 6 },
  { value: "Altenew", count: 3 },
  { value: "Peters Stamp Company", count: 2 },
  { value: "Picket Fence Studios", count: 1 },
];

describe("rankSuggestions", () => {
  it("with no query, sorts by usage frequency then alphabetical", () => {
    const tied = [
      { value: "Zebra", count: 5 },
      { value: "Apple", count: 5 },
      { value: "Mango", count: 9 },
    ];
    const result = rankSuggestions(tied, undefined, 10);
    expect(result.map((r) => r.value)).toEqual(["Mango", "Apple", "Zebra"]);
  });

  it("with no query, honours the limit", () => {
    const result = rankSuggestions(brands, undefined, 2);
    expect(result).toHaveLength(2);
    expect(result[0].value).toBe("Stampin' Up!");
    expect(result[1].value).toBe("Spellbinders");
  });

  it("ranks prefix matches above mid-string fuzzy matches", () => {
    const result = rankSuggestions(brands, "peters", 10);
    expect(result[0].value).toBe("Peters Stamp Company");
    expect(result[0].score).toBeGreaterThanOrEqual(0.9);
  });

  it("is case-insensitive", () => {
    const result = rankSuggestions(brands, "PETERS", 10);
    expect(result[0].value).toBe("Peters Stamp Company");
  });

  it("surfaces substring matches (not just prefix)", () => {
    const result = rankSuggestions(brands, "stamp", 10);
    const names = result.map((r) => r.value);
    expect(names).toContain("Stampin' Up!");
    expect(names).toContain("Peters Stamp Company");
  });

  it("tolerates small typos via fuzzy score", () => {
    const result = rankSuggestions(brands, "stampin up", 10);
    expect(result[0].value).toBe("Stampin' Up!");
  });

  it("drops candidates below the minimum score", () => {
    // Nothing in the list looks remotely like this
    const result = rankSuggestions(brands, "wholly unrelated junk", 10);
    expect(result).toHaveLength(0);
  });

  it("ignores leading/trailing whitespace in the query", () => {
    const result = rankSuggestions(brands, "   altenew   ", 10);
    expect(result[0].value).toBe("Altenew");
  });

  it("returns empty when all candidates are empty", () => {
    expect(rankSuggestions([], "anything", 10)).toEqual([]);
    expect(rankSuggestions([], undefined, 10)).toEqual([]);
  });

  it("breaks score ties by usage count", () => {
    const sameScore = [
      { value: "Peters A", count: 1 },
      { value: "Peters B", count: 10 },
    ];
    const result = rankSuggestions(sameScore, "peters", 10);
    expect(result[0].value).toBe("Peters B");
    expect(result[1].value).toBe("Peters A");
  });
});
